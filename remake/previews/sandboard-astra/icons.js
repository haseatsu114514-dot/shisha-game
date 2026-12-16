const paths = {
  left: "M23 3L9 16l14 13h-9L0 16 14 3z",
  right: "M9 3l14 13L9 29h9l14-13L18 3z",
  jump: "M1 19L16 3l15 16h-9l-6-7-6 7zm0 11L16 14l15 16h-9l-6-7-6 7z",
  land: "M12 3h8v10h9L16 25 3 13h9zM3 27h26v4H3z",
  boost: "M14 1h14L17 13h10L6 32l6-15H4Z",
  sound: "M2 11h6l9-7v24l-9-7H2zm18 0q5 5 0 10l2 2q7-7 0-14zm4-5q10 10 0 20l2 2q12-12 0-24z",
  mute: "M2 11h6l9-7v24l-9-7H2zm18 1 2-2 4 4 4-4 2 2-4 4 4 4-2 2-4-4-4 4-2-2 4-4z",
  flag: "M3 2H6V30H3ZM9 3H16V10H9ZM23 3H30V10H23ZM16 10H23V17H16ZM9 17H16V24H9ZM23 17H30V24H23Z",
  book: "M1 5Q8 3 15 7V28Q8 24 1 26ZM31 5Q24 3 17 7V28Q24 24 31 26Z",
  lock: "M6 14h20v15H6zm3 0V9a7 7 0 0 1 14 0v5h-4V9a3 3 0 0 0-6 0v5z",
};
export const icon = name => `<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${paths[name]}"/></svg>`;
