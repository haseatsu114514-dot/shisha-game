import { CLOUD_SAVE_CONFLICT } from "./cloud-save-sync.js";

// クラウド保存を使う端末だけで読み込む（タイトルで開いたとき・Google でログインした端末がセーブしたとき・CLS02）。
// すべて同じ版の Firebase Web SDK を使う。
const SDK_BASE = "https://www.gstatic.com/firebasejs/12.12.0/";

export async function connectCloudSave(config) {
  const [appSdk, authSdk, dbSdk] = await Promise.all(
    ["app", "auth", "firestore"].map(name => import(`${SDK_BASE}firebase-${name}.js`)),
  );
  const app = appSdk.initializeApp(config, "suien-cloud-save");
  const auth = authSdk.getAuth(app);
  const db = dbSdk.getFirestore(app);
  await auth.authStateReady();
  return {
    async signIn() {
      const provider = new authSdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      // 以前のゲスト（匿名）は Google に連携して、同じ所に残ったセーブを引き継ぐ。新しいゲストは作らない（CLS01）
      const guest = auth.currentUser;
      if (!guest?.isAnonymous) {
        await authSdk.signInWithPopup(auth, provider);
        return;
      }
      try {
        await authSdk.linkWithPopup(guest, provider);
      } catch (error) {
        if (error.code !== "auth/credential-already-in-use") throw error;
        const credential = authSdk.GoogleAuthProvider.credentialFromError(error);
        if (!credential) throw error;
        await authSdk.signInWithCredential(auth, credential);
      }
    },
    signOut: () => authSdk.signOut(auth),
    onUser: listener => authSdk.onAuthStateChanged(auth, listener),
    currentUser: () => auth.currentUser,
    ...createSaveRemote(dbSdk, db, config.versionedSaves === true),
  };
}

// 保存時に大きな旧本文を毎回ダウンロードしない。移行後は親が版番号と参照先だけを持つ。
// 3枠のうち通常は直前の版を残し、明示的な上書き直前の版は次の上書きまで保護する。
const SLOTS = ["a", "b", "c"];
export function createSaveRemote(dbSdk, db, versionedSaves) {
  const saveRef = uid => dbSdk.doc(db, "gameSaves", uid);
  const bodyRef = (uid, slot) => dbSdk.doc(db, "gameSaves", uid, "versions", slot);
  async function readHead(uid) {
    const snapshot = await dbSdk.getDocFromServer(saveRef(uid));
    return snapshot.exists() ? snapshot.data() : null;
  }
  return {
    async revision(uid) { return (await readHead(uid))?.revision; },
    async read(uid, { history: includeHistory = false } = {}) {
      const head = await readHead(uid);
      if (head?.version !== 2) return head;
      // 通常の確認では最新1件だけ。履歴を開いた時にだけ追加の本文を取りに行く。
      const slots = includeHistory ? [head.current, head.previous, head.pinned] : [head.current];
      const rows = await Promise.all(slots.map(async slot => {
        if (!slot) return null;
        const body = await dbSdk.getDocFromServer(bodyRef(uid, slot));
        return body.exists() ? body.data() : null;
      }));
      const [current, ...history] = rows;
      // 他端末が読み込み中に枠を再利用した場合は、新旧を混ぜず再確認させる。
      if (!current || current.revision !== head.revision ||
          history.some(row => row && row.revision >= head.revision)) throw new Error(CLOUD_SAVE_CONFLICT);
      return {
        ...current,
        hasHistory: !!(head.previous || head.pinned),
        history: history.filter(Boolean).sort((a, b) => b.revision - a.revision),
      };
    },
    write(uid, expectedRevision, { payload, digest }, { protect = false } = {}) {
      const ref = saveRef(uid);
      return dbSdk.runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        const old = snapshot.exists() ? snapshot.data() : null;
        const revision = old ? old.revision : 0;
        if (revision !== expectedRevision) throw new Error(CLOUD_SAVE_CONFLICT);
        const next = revision + 1;
        const updatedAt = dbSdk.serverTimestamp();
        const body = { payload, digest, revision: next, updatedAt };
        if (old?.version !== 2 && !versionedSaves) {
          transaction.set(ref, body);
          return next;
        }

        // 初回だけ旧形式の本文も同じトランザクション内で退避する。
        const migrate = old && old.version !== 2;
        if (migrate) transaction.set(bodyRef(uid, "a"), old);
        const prior = migrate ? "a" : old?.current ?? null;
        const previous = protect ? old?.previous ?? null : prior;
        const pinned = protect ? prior : old?.pinned ?? null;
        const current = SLOTS.find(slot => slot !== previous && slot !== pinned);
        transaction.set(bodyRef(uid, current), body);
        transaction.set(ref, { version: 2, revision: next, current, previous, pinned, updatedAt });
        return next;
      });
    },
  };
}
