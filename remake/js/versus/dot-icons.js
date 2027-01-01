// 水煙VSのドットの印。1粒＝1pxの升目で描いてあるので、CSSでは粒の数のまま（24粒なら24pxか48px）の大きさで出す。
// 操作の印は HackerNoon Pixel Icon Library（CC BY 4.0・vendor/hackernoon/SOURCES.txt）。
// 味・工程・票の理由・ハート・星は、このゲームで使ってきた形を粒にした物。

const DOTS = {
  // HackerNoon
  message: "M2 1h20v1h-20zM1 2h22v6h-22zM1 8h5v1h-5zM8 8h3v1h-3zM13 8h3v1h-3zM18 8h5v1h-5zM1 9h4v2h-4zM9 9h1v2h-1zM14 9h1v2h-1zM19 9h4v2h-4zM1 11h5v1h-5zM8 11h3v1h-3zM13 11h3v1h-3zM18 11h5v1h-5zM1 12h22v6h-22zM2 18h20v1h-20zM8 19h5v1h-5zM8 20h3v1h-3zM8 21h2v1h-2zM8 22h1v1h-1z",
  check: "M10 1h4v1h-4zM9 2h6v1h-6zM5 3h14v1h-14zM4 4h16v1h-16zM3 5h18v3h-18zM3 8h12v1h-12zM16 8h5v1h-5zM2 9h12v1h-12zM17 9h5v1h-5zM1 10h7v1h-7zM9 10h4v1h-4zM17 10h6v1h-6zM1 11h6v2h-6zM10 11h2v1h-2zM16 11h7v1h-7zM15 12h8v1h-8zM1 13h7v1h-7zM14 13h9v1h-9zM2 14h7v1h-7zM13 14h9v1h-9zM3 15h7v1h-7zM12 15h9v1h-9zM3 16h18v3h-18zM4 19h16v1h-16zM5 20h14v1h-14zM9 21h6v1h-6zM10 22h4v1h-4z",
  vote: "M6 4h12v1h-12zM5 5h14v2h-14zM5 7h9v1h-9zM15 7h4v1h-4zM5 8h8v1h-8zM16 8h3v1h-3zM5 9h4v1h-4zM10 9h2v1h-2zM15 9h4v1h-4zM5 10h3v1h-3zM14 10h5v1h-5zM5 11h4v1h-4zM13 11h6v1h-6zM5 12h5v1h-5zM12 12h7v1h-7zM5 13h14v4h-14zM2 14h2v1h-2zM20 14h2v1h-2zM1 15h3v1h-3zM20 15h3v1h-3zM1 16h2v2h-2zM21 16h2v2h-2zM1 18h22v1h-22zM2 19h20v1h-20z",
  trophy: "M6 2h12v2h-12zM1 4h22v2h-22zM1 6h2v3h-2zM5 6h14v1h-14zM21 6h2v3h-2zM6 7h12v2h-12zM2 9h2v2h-2zM7 9h11v1h-11zM20 9h2v2h-2zM7 10h10v2h-10zM3 11h2v1h-2zM19 11h2v1h-2zM4 12h2v1h-2zM8 12h8v1h-8zM18 12h2v1h-2zM5 13h14v1h-14zM6 14h12v1h-12zM9 15h6v1h-6zM11 16h2v3h-2zM7 19h10v3h-10z",
  clock: "M9 1h6v1h-6zM7 2h10v1h-10zM5 3h14v1h-14zM4 4h16v1h-16zM3 5h8v2h-8zM13 5h8v2h-8zM2 7h9v2h-9zM13 7h9v2h-9zM1 9h10v5h-10zM13 9h10v4h-10zM14 13h9v1h-9zM1 14h11v1h-11zM15 14h8v1h-8zM2 15h11v1h-11zM16 15h6v1h-6zM2 16h12v1h-12zM15 16h7v1h-7zM3 17h18v2h-18zM4 19h16v1h-16zM5 20h14v1h-14zM7 21h10v1h-10zM9 22h6v1h-6z",
  home: "M11 1h2v1h-2zM10 2h4v1h-4zM9 3h6v1h-6zM8 4h8v1h-8zM7 5h10v1h-10zM6 6h12v1h-12zM5 7h14v1h-14zM4 8h16v1h-16zM3 9h18v1h-18zM2 10h20v1h-20zM1 11h22v1h-22zM4 12h16v4h-16zM4 16h5v6h-5zM15 16h5v6h-5zM5 22h4v1h-4zM15 22h4v1h-4z",
  save: "M10 1h4v9h-4zM5 7h2v1h-2zM17 7h2v1h-2zM4 8h4v1h-4zM16 8h4v1h-4zM4 9h5v1h-5zM15 9h5v1h-5zM5 10h14v1h-14zM6 11h12v1h-12zM7 12h10v1h-10zM8 13h8v1h-8zM9 14h6v1h-6zM10 15h4v1h-4zM11 16h2v1h-2zM2 20h20v3h-20z",
  post: "M11 1h2v1h-2zM10 2h4v1h-4zM9 3h6v1h-6zM8 4h8v1h-8zM7 5h10v1h-10zM6 6h12v1h-12zM5 7h14v1h-14zM4 8h5v1h-5zM10 8h4v9h-4zM15 8h5v1h-5zM4 9h4v1h-4zM16 9h4v1h-4zM5 10h2v1h-2zM17 10h2v1h-2zM2 20h20v3h-20z",
  copy: "M8 1h8v1h-8zM17 1h1v1h-1zM7 2h9v5h-9zM17 2h2v1h-2zM17 3h3v1h-3zM17 4h4v1h-4zM3 5h3v1h-3zM17 5h5v1h-5zM2 6h4v14h-4zM7 7h15v11h-15zM8 18h13v1h-13zM2 20h14v2h-14zM3 22h12v1h-12z",
  zoom: "M7 1h6v1h-6zM5 2h10v1h-10zM4 3h12v1h-12zM3 4h14v1h-14zM2 5h7v2h-7zM11 5h7v2h-7zM1 7h8v2h-8zM11 7h8v2h-8zM1 9h4v2h-4zM15 9h4v2h-4zM1 11h8v2h-8zM11 11h8v2h-8zM2 13h7v2h-7zM11 13h7v2h-7zM3 15h14v1h-14zM4 16h12v1h-12zM18 16h1v1h-1zM5 17h10v1h-10zM17 17h3v1h-3zM7 18h6v1h-6zM16 18h5v1h-5zM17 19h5v1h-5zM18 20h5v1h-5zM19 21h4v1h-4zM20 22h2v1h-2z",
  whole: "M2 1h7v1h-7zM15 1h7v1h-7zM1 2h8v2h-8zM15 2h8v2h-8zM1 4h3v5h-3zM20 4h3v5h-3zM1 15h3v5h-3zM20 15h3v5h-3zM1 20h8v2h-8zM15 20h8v2h-8zM2 22h7v1h-7zM15 22h7v1h-7z",
  film: "M3 5h12v1h-12zM2 6h13v1h-13zM21 6h1v1h-1zM1 7h15v10h-15zM20 7h3v1h-3zM19 8h4v1h-4zM18 9h5v6h-5zM19 15h4v1h-4zM20 16h3v1h-3zM2 17h13v1h-13zM21 17h1v1h-1zM3 18h12v1h-12z",
  staff: "M5 4h2v1h-2zM17 4h2v1h-2zM4 5h4v1h-4zM10 5h4v1h-4zM16 5h4v1h-4zM4 6h3v1h-3zM9 6h6v1h-6zM17 6h3v1h-3zM5 7h2v1h-2zM8 7h8v4h-8zM17 7h2v1h-2zM2 9h5v1h-5zM17 9h5v1h-5zM1 10h6v2h-6zM17 10h6v2h-6zM9 11h6v1h-6zM2 12h6v1h-6zM10 12h4v1h-4zM16 12h6v1h-6zM8 15h8v1h-8zM6 16h12v1h-12zM5 17h14v1h-14zM4 18h16v3h-16zM5 21h14v1h-14z",
  play: "M3 1h3v1h-3zM2 2h6v1h-6zM2 3h8v1h-8zM2 4h9v1h-9zM2 5h11v1h-11zM2 6h13v1h-13zM2 7h14v1h-14zM2 8h16v1h-16zM2 9h18v1h-18zM2 10h19v1h-19zM2 11h20v2h-20zM2 13h19v1h-19zM2 14h18v1h-18zM2 15h16v1h-16zM2 16h14v1h-14zM2 17h13v1h-13zM2 18h11v1h-11zM2 19h9v1h-9zM2 20h8v1h-8zM2 21h6v1h-6zM3 22h3v1h-3z",
  // このゲームの絵
  equal: "M3 6h18v4h-18zM3 14h18v4h-18z",
  yes: "M19 3h2v1h-2zM18 4h4v1h-4zM17 5h6v1h-6zM16 6h8v1h-8zM15 7h9v1h-9zM4 8h2v1h-2zM14 8h9v1h-9zM3 9h4v1h-4zM13 9h9v1h-9zM2 10h6v1h-6zM12 10h9v1h-9zM1 11h8v1h-8zM11 11h9v1h-9zM1 12h18v1h-18zM2 13h16v1h-16zM3 14h14v1h-14zM4 15h12v1h-12zM5 16h10v1h-10zM6 17h8v1h-8zM7 18h6v1h-6zM8 19h4v1h-4zM9 20h2v1h-2z",
  no: "M4 2h2v1h-2zM18 2h2v1h-2zM3 3h4v1h-4zM17 3h4v1h-4zM2 4h6v1h-6zM16 4h6v1h-6zM2 5h7v1h-7zM15 5h7v1h-7zM3 6h7v1h-7zM14 6h7v1h-7zM4 7h7v1h-7zM13 7h7v1h-7zM5 8h14v1h-14zM6 9h12v1h-12zM7 10h10v1h-10zM8 11h8v2h-8zM7 13h10v1h-10zM6 14h12v1h-12zM5 15h14v1h-14zM4 16h7v1h-7zM13 16h7v1h-7zM3 17h7v1h-7zM14 17h7v1h-7zM2 18h7v1h-7zM15 18h7v1h-7zM2 19h6v1h-6zM16 19h6v1h-6zM3 20h4v1h-4zM17 20h4v1h-4zM4 21h2v1h-2zM18 21h2v1h-2z",
  flame: "M12 1h1v1h-1zM12 2h2v1h-2zM12 3h3v1h-3zM11 4h4v1h-4zM11 5h5v1h-5zM10 6h6v1h-6zM9 7h7v2h-7zM18 8h1v1h-1zM8 9h8v2h-8zM17 9h2v1h-2zM5 10h1v1h-1zM17 10h3v1h-3zM4 11h2v1h-2zM8 11h12v2h-12zM4 12h3v1h-3zM4 13h16v1h-16zM4 14h8v1h-8zM13 14h7v1h-7zM4 15h7v1h-7zM14 15h6v1h-6zM4 16h6v1h-6zM15 16h5v2h-5zM4 17h5v2h-5zM15 18h4v2h-4zM5 19h4v1h-4zM6 20h4v1h-4zM14 20h4v1h-4zM7 21h10v1h-10zM9 22h6v1h-6z",
  leaf: "M21 1h1v1h-1zM19 2h3v1h-3zM16 3h6v1h-6zM12 4h10v1h-10zM10 5h12v1h-12zM8 6h14v1h-14zM7 7h15v1h-15zM7 8h5v1h-5zM13 8h8v1h-8zM6 9h5v1h-5zM12 9h9v1h-9zM6 10h3v1h-3zM10 10h11v1h-11zM6 11h2v1h-2zM9 11h12v1h-12zM6 12h1v1h-1zM8 12h12v1h-12zM7 13h13v1h-13zM6 14h13v1h-13zM5 15h13v1h-13zM4 16h13v1h-13zM3 17h5v1h-5zM9 17h6v1h-6zM3 18h4v1h-4zM2 19h4v1h-4zM2 20h3v1h-3zM3 21h1v1h-1z",
  wind: "M12 1h4v1h-4zM10 2h7v1h-7zM10 3h8v1h-8zM9 4h4v1h-4zM15 4h4v1h-4zM16 5h3v2h-3zM15 7h4v1h-4zM4 8h14v1h-14zM3 9h14v1h-14zM2 10h14v1h-14zM4 13h15v1h-15zM3 14h17v1h-17zM2 15h19v1h-19zM18 16h4v1h-4zM19 17h3v2h-3zM4 18h6v1h-6zM3 19h7v1h-7zM12 19h4v1h-4zM18 19h4v1h-4zM2 20h7v1h-7zM13 20h8v1h-8zM13 21h7v1h-7zM15 22h4v1h-4z",
  water: "M11 2h2v1h-2zM10 3h4v2h-4zM9 5h6v1h-6zM8 6h8v1h-8zM7 7h10v2h-10zM6 9h12v1h-12zM5 10h14v2h-14zM4 12h16v2h-16zM4 14h3v3h-3zM9 14h11v2h-11zM10 16h10v1h-10zM4 17h4v1h-4zM11 17h9v1h-9zM5 18h4v1h-4zM13 18h6v2h-6zM5 19h5v1h-5zM6 20h12v1h-12zM7 21h10v1h-10zM9 22h6v1h-6z",
  holes: "M9 2h6v1h-6zM7 3h10v1h-10zM5 4h14v1h-14zM4 5h16v1h-16zM4 6h4v1h-4zM11 6h3v3h-3zM17 6h3v1h-3zM3 7h5v2h-5zM17 7h4v2h-4zM2 9h20v2h-20zM2 11h3v3h-3zM8 11h3v3h-3zM14 11h3v3h-3zM20 11h2v3h-2zM2 14h20v1h-20zM3 15h18v1h-18zM3 16h5v1h-5zM11 16h3v3h-3zM17 16h4v1h-4zM4 17h4v2h-4zM17 17h3v2h-3zM5 19h14v1h-14zM7 20h10v1h-10zM9 21h6v1h-6z",
  steam: "M10 3h4v4h-4zM3 10h4v4h-4zM11 10h2v2h-2zM17 10h4v4h-4zM10 12h4v2h-4zM9 14h6v2h-6zM8 16h8v2h-8zM7 18h4v1h-4zM13 18h4v1h-4zM7 19h2v1h-2zM15 19h2v1h-2zM6 20h1v1h-1zM17 20h1v1h-1z",
  box: "M11 2h2v1h-2zM8 3h8v1h-8zM5 4h14v2h-14zM8 6h8v1h-8zM3 7h1v1h-1zM11 7h2v1h-2zM20 7h1v1h-1zM3 8h4v1h-4zM17 8h4v1h-4zM3 9h7v1h-7zM14 9h7v1h-7zM3 10h8v9h-8zM13 10h8v9h-8zM4 19h7v1h-7zM13 19h7v1h-7zM7 20h4v1h-4zM13 20h4v1h-4zM10 21h1v1h-1zM13 21h1v1h-1z",
  gift: "M4 1h5v1h-5zM15 1h5v1h-5zM3 2h7v1h-7zM14 2h7v1h-7zM3 3h2v2h-2zM8 3h3v1h-3zM13 3h3v1h-3zM19 3h2v2h-2zM9 4h6v1h-6zM3 5h3v1h-3zM10 5h4v1h-4zM18 5h3v1h-3zM4 6h6v1h-6zM11 6h2v1h-2zM14 6h6v1h-6zM1 8h9v4h-9zM11 8h2v4h-2zM14 8h9v4h-9zM2 13h8v10h-8zM11 13h2v10h-2zM14 13h8v10h-8z",
  coal: "M15 3h1v1h-1zM8 4h1v1h-1zM15 4h4v1h-4zM5 5h4v1h-4zM14 5h7v2h-7zM3 6h7v2h-7zM14 7h6v1h-6zM4 8h6v1h-6zM13 8h7v2h-7zM4 9h7v1h-7zM4 10h5v1h-5zM15 10h4v1h-4zM5 11h1v1h-1zM18 11h1v1h-1zM2 14h20v1h-20zM3 15h18v2h-18zM4 17h16v1h-16zM5 18h14v2h-14zM6 20h12v1h-12z",
};

const TASTES = {
  fruit: "M9 2h2v1h-2zM8 3h1v2h-1zM5 5h6v1h-6zM4 6h8v1h-8zM3 7h10v2h-10zM4 9h8v3h-8zM5 12h6v1h-6z",
  sweet: "M6 5h4v1h-4zM2 6h1v1h-1zM5 6h6v4h-6zM13 6h1v1h-1zM2 7h2v2h-2zM12 7h2v2h-2zM2 9h1v1h-1zM13 9h1v1h-1zM6 10h4v1h-4z",
  fresh: "M7 2h5v1h-5zM6 3h5v2h-5zM5 5h5v1h-5zM4 6h5v1h-5zM4 7h7v1h-7zM4 8h6v1h-6zM6 9h3v1h-3zM5 10h2v1h-2zM5 11h1v1h-1zM4 12h1v1h-1z",
  deep: "M4 4h1v1h-1zM3 5h2v2h-2zM2 7h3v2h-3zM3 9h3v1h-3zM3 10h4v1h-4zM4 11h8v1h-8zM5 12h6v1h-6zM7 13h1v1h-1z",
};

// 好みの印。好きはハート、大好きは金の星、苦手は割れたハート。大きい組は審査員ごとの欄、小さい組は枠の中と凡例に使う。
const p = (name, d) => `<path class="${name}" d="${d}"/>`;
const bigHeart = p("heart", "M4 3h6v1h-6zM14 3h6v1h-6zM3 4h8v1h-8zM13 4h8v1h-8zM2 5h20v1h-20zM1 6h22v5h-22zM2 11h20v1h-20zM3 12h18v1h-18zM4 13h16v1h-16zM5 14h14v1h-14zM6 15h12v1h-12zM7 16h10v1h-10zM8 17h8v1h-8zM9 18h6v1h-6zM10 19h4v1h-4zM11 20h2v1h-2z") + p("light", "M3 6h2v1h-1v3h-1z");
const heart = p("heart", "M2 0h2v1h-2zM7 0h2v1h-2zM1 1h4v1h-4zM6 1h4v1h-4zM0 2h11v3h-11zM1 5h9v1h-9zM2 6h7v1h-7zM3 7h5v1h-5zM4 8h3v1h-3zM5 9h1v1h-1z") + p("light", "M1 2h2v1h-2zM1 3h1v1h-1z");
const crack = p("crack", "M2 0h2v1h-2zM8 0h2v1h-2zM1 1h4v1h-4zM7 1h4v1h-4zM0 2h5v1h-5zM6 2h6v2h-6zM0 3h4v1h-4zM0 4h5v1h-5zM7 4h5v1h-5zM1 5h3v1h-3zM6 5h5v1h-5zM2 6h3v1h-3zM7 6h3v1h-3zM3 7h1v1h-1zM6 7h3v1h-3zM4 8h1v2h-1zM7 8h1v1h-1zM6 9h1v1h-1z") + p("light", "M1 2h2v1h-2zM1 3h1v1h-1z");
const bigStar = p("rim", "M11 0h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM9 2h1v2h-1zM13 2h1v2h-1zM8 4h1v2h-1zM14 4h1v2h-1zM7 6h1v1h-1zM15 6h1v1h-1zM1 7h7v1h-7zM15 7h7v1h-7zM0 8h1v2h-1zM22 8h1v2h-1zM1 10h1v1h-1zM21 10h1v1h-1zM2 11h1v1h-1zM20 11h1v1h-1zM3 12h1v1h-1zM19 12h1v1h-1zM4 13h1v3h-1zM18 13h1v3h-1zM3 16h1v3h-1zM19 16h1v3h-1zM11 18h1v1h-1zM2 19h1v3h-1zM9 19h2v1h-2zM12 19h2v1h-2zM20 19h1v3h-1zM7 20h2v1h-2zM14 20h2v1h-2zM5 21h2v1h-2zM16 21h2v1h-2zM3 22h2v1h-2zM18 22h2v1h-2z")
  + p("star", "M12 3h1v1h-1zM12 4h2v1h-2zM11 5h3v1h-3zM11 6h4v1h-4zM10 7h5v1h-5zM10 8h12v1h-12zM8 9h13v1h-13zM6 10h14v1h-14zM5 11h14v1h-14zM4 12h14v1h-14zM5 13h12v1h-12zM5 14h11v2h-11zM4 16h12v1h-12zM4 17h7v1h-7zM12 17h4v1h-4zM4 18h5v1h-5zM14 18h3v1h-3zM3 19h4v1h-4zM16 19h2v1h-2zM3 20h2v1h-2zM18 20h1v1h-1z")
  + p("light", "M11 1h1v1h-1zM10 2h3v1h-3zM10 3h2v1h-2zM9 4h3v1h-3zM9 5h2v1h-2zM8 6h3v1h-3zM8 7h2v1h-2zM1 8h9v1h-9zM1 9h7v1h-7zM2 10h4v1h-4zM3 11h2v1h-2z")
  + p("shade", "M21 9h1v1h-1zM20 10h1v1h-1zM19 11h1v1h-1zM18 12h1v1h-1zM17 13h1v1h-1zM16 14h2v2h-2zM16 16h3v2h-3zM11 17h1v1h-1zM9 18h2v1h-2zM12 18h2v1h-2zM17 18h2v1h-2zM7 19h2v1h-2zM14 19h2v1h-2zM18 19h2v1h-2zM5 20h2v1h-2zM16 20h2v1h-2zM19 20h1v1h-1zM3 21h2v1h-2zM18 21h2v1h-2z");
const star = p("rim", "M7 0h1v1h-1zM6 1h1v2h-1zM8 1h1v2h-1zM5 3h1v1h-1zM9 3h1v1h-1zM1 4h5v1h-5zM9 4h5v1h-5zM0 5h1v1h-1zM14 5h1v1h-1zM1 6h1v1h-1zM13 6h1v1h-1zM2 7h1v1h-1zM12 7h1v1h-1zM3 8h1v2h-1zM11 8h1v2h-1zM2 10h1v2h-1zM7 10h1v1h-1zM12 10h1v2h-1zM5 11h2v1h-2zM8 11h2v1h-2zM1 12h1v1h-1zM3 12h2v1h-2zM10 12h2v1h-2zM13 12h1v1h-1zM2 13h1v1h-1zM12 13h1v1h-1z") + p("star", "M7 1h1v2h-1zM6 3h3v2h-3zM1 5h13v1h-13zM2 6h11v1h-11zM3 7h9v1h-9zM4 8h7v2h-7zM3 10h4v1h-4zM8 10h4v1h-4zM3 11h2v1h-2zM10 11h2v1h-2zM2 12h1v1h-1zM12 12h1v1h-1z");
const at = (body, x, y) => `<g transform="translate(${x} ${y})">${body}</g>`;
// 斜めの枠。中身に合わせて横幅だけを変える。
const frame = w => p("frame", `M5 0h${w - 5}v4h-1v5h-1v5h-1v5h-${w - 3}v-4h1v-5h1v-5h1v-4h2z`)
  + p("well", `M6 1h${w - 7}v3h-1v5h-1v5h-1v4h-${w - 5}v-3h1v-5h1v-5h1v-3h2z`);

const LIKING = {
  favorite: [23, 23, bigStar], liked: [24, 20, at(bigHeart, 0, -2)], low: [24, 20, `<g transform="scale(2)">${crack}</g>`], even: [14, 4, p("dash", "M0 0h14v4h-14z")],
};
const SMALL = {
  favorite: [15, 14, star], liked: [11, 10, heart], low: [12, 10, crack], even: [11, 10, p("dash", "M1 4h9v2h-9z")],
};
const FRAMED = {
  hot: [27, at(star, 6, 3)], liked: [27, at(heart, 8, 5)], low: [27, at(crack, 7, 5)], even: [27, p("dash", "M8 8h11v3h-11z")],
  mixed: [37, at(heart, 6, 5) + at(crack, 18, 5)],
};

const WHO = { all: "M6 0h4v1h-4zM5 1h6v3h-6zM1 2h2v1h-2zM13 2h2v1h-2zM0 3h4v2h-4zM12 3h4v2h-4zM6 4h4v1h-4zM1 5h2v1h-2zM13 5h2v1h-2zM5 6h6v1h-6zM0 7h3v1h-3zM4 7h8v1h-8zM13 7h3v1h-3zM0 8h2v2h-2zM3 8h10v3h-10zM14 8h2v2h-2z", one: "M6 0h4v1h-4zM5 1h6v3h-6zM6 4h4v1h-4zM5 6h6v1h-6zM4 7h8v1h-8zM3 8h10v3h-10z" };

const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${body}</svg>`;

/** 24粒の印。 */
export const dot = name => svg(24, 24, `<path d="${DOTS[name]}"/>`);
/** 小さな箱の角に重ねる拡大鏡（12粒）。 */
export const zoomBadge = () => svg(12, 12, `<path d="M2 0h5v1h-5zM1 1h7v1h-7zM0 2h4v2h-4zM5 2h4v2h-4zM0 4h2v1h-2zM7 4h2v1h-2zM0 5h4v2h-4zM5 5h4v2h-4zM1 7h7v1h-7zM2 8h7v1h-7zM7 9h3v1h-3zM8 10h3v1h-3zM9 11h2v1h-2z"/>`);
/** 味の印（16粒）。色は文字色を継ぐ。 */
export const tasteDot = id => svg(16, 16, `<path d="${TASTES[id]}"/>`);
/** 一人ずつの好み。small は凡例用。 */
export const likingDot = (status, small = false) => svg(...(small ? SMALL : LIKING)[status]);
/** 全体（all）と個人（one）の見出し。 */
export const whoDot = who => svg(16, 11, `<path d="${WHO[who]}"/>`);
/** 枠つき＝審査員全体の人気度。 */
export function overallDot(status) {
  const [w, body] = FRAMED[status];
  return svg(w, 19, frame(w) + body);
}
