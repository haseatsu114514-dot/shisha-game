"use strict";
const { onRequest } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { handler } = require("./recovery");

const db = getFirestore(initializeApp());
exports.recovery = onRequest({
  region: "asia-northeast1",
  maxInstances: 10,
  concurrency: 16,
  timeoutSeconds: 30,
}, handler(db, process.env.FUNCTIONS_EMULATOR === "true"));
