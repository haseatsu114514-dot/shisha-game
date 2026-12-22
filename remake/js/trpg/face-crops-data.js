// TRPG circular face-icon crops. Generated from measured cheek width + eye line.
// FACE_FRAC = cheek-to-cheek (excluding hair/hats/hoods) as a fraction of the circle.
// EYE_Y = iris line from the top of the circle.
export const FACE_FRAC = 0.46;
export const EYE_Y = 0.42;

// Source-pixel horizontal bounds for hair and other wide parts of standing
// portraits. The bounds cover every expression used in the TRPG dialogue.
export const STANDING_PORTRAIT_BOUNDS = {
  classic: { ageha: [284, 684], hiyori: [329, 637] },
  new: { ageha: [279, 703], hiyori: [409, 727] },
};

// Wide hair, headwear and small accessories in role portraits. Long props can
// extend beyond the bust crop. Keys match the existing costume frame records.
export const COSTUME_PORTRAIT_BOUNDS = {
  "doll-requiem/ageha/kirara": [295, 706],
  "doll-requiem/ageha/marie": [312, 693],
  "doll-requiem/hiyori/cecilia": [416, 715],
  "moonflower-encore/ageha/kirara": [233, 712],
  "moonflower-encore/ageha/moka": [295, 713],
  "purikura-hero/ageha/lovely": [315, 726],
  "purikura-hero/ageha/beatrice": [329, 691],
  "purikura-hero/kuraudo/shion": [278, 646],
  "purikura-hero/regularb/shion": [293, 631],
  "shark-island/hiyori/nerine": [421, 697],
  "stage-ghost/samechan/hiremaru": [277, 668],
  "stage-ghost/samechan/minamo": [246, 620],
  "thorn-princess/hiyori/mira": [335, 650],
  "thorn-princess/hiyori/dahlia": [335, 648],
};

/** 本人の立ち絵（新版・通常の表情）の頭 [左右の中心, てっぺん, あご]。896×1200 の画素。役衣装の frames.json の face.head と同じ測り方（帽子・結んだ髪は入れない）。 */
export const PORTRAIT_HEADS = {
  hajime: [478, 74.5, 245.5],
  hiyori: [499, 173.5, 323.5],
  samechan: [461.5, 106, 274],
  tsumugi: [433, 306, 489],
  ageha: [478.5, 225, 392],
  adam: [432.5, 62.5, 230.5],
  kuraudo: [459, 64.5, 222.5],
  sumi: [421, 64.5, 230.5],
  salaryman: [439.5, 50.5, 204.5],
  sai: [478.5, 60.5, 220.5],
  regulara: [433, 61.5, 218.5],
  regularb: [454.5, 61, 206],
};

/** Per-style standing-portrait crops used by TRPG seat / companion / cover circles. */
export const PORTRAIT_FRAMES = {
  "classic": {
    "hajime": {
      "box": [
        427,
        185,
        635,
        394
      ],
      "box_exact": [
        426.65,
        185.35,
        635.35,
        394.04
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 531.0,
        "eye_y": 273.0,
        "w": 96,
        "eye_l": [
          520.0,
          266.0
        ],
        "eye_r": [
          569.0,
          280.0
        ],
        "cheeks": [
          483,
          579,
          290
        ]
      }
    },
    "hiyori": {
      "box": [
        337,
        236,
        519,
        418
      ],
      "box_exact": [
        336.7,
        235.8,
        519.3,
        418.41
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 428.0,
        "eye_y": 312.5,
        "w": 84,
        "eye_l": [
          399.0,
          321.0
        ],
        "eye_r": [
          439.0,
          304.0
        ],
        "cheeks": [
          386,
          470,
          330
        ]
      }
    },
    "samechan": {
      "box": [
        366,
        309,
        574,
        518
      ],
      "box_exact": [
        365.65,
        308.85,
        574.35,
        517.54
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 470.0,
        "eye_y": 396.5,
        "w": 96,
        "eye_l": [
          437.0,
          406.0
        ],
        "eye_r": [
          484.0,
          387.0
        ],
        "cheeks": [
          422,
          518,
          410
        ]
      }
    },
    "tsumugi": {
      "box": [
        321,
        327,
        543,
        549
      ],
      "box_exact": [
        321.13,
        327.37,
        542.87,
        549.11
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 432.0,
        "eye_y": 420.5,
        "w": 102,
        "eye_l": [
          400.0,
          427.0
        ],
        "eye_r": [
          456.0,
          414.0
        ],
        "cheeks": [
          381,
          483,
          437
        ]
      }
    },
    "ageha": {
      "box": [
        381,
        254,
        577,
        449
      ],
      "box_exact": [
        381.17,
        253.83,
        576.83,
        449.48
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 479.0,
        "eye_y": 336.0,
        "w": 90,
        "eye_l": [
          453.0,
          343.0
        ],
        "eye_r": [
          502.0,
          329.0
        ],
        "cheeks": [
          434,
          524,
          350
        ]
      }
    },
    "adam": {
      "box": [
        338,
        141,
        527,
        330
      ],
      "box_exact": [
        337.93,
        141.07,
        527.07,
        330.2
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 432.5,
        "eye_y": 220.5,
        "w": 87,
        "eye_l": [
          406.0,
          222.0
        ],
        "eye_r": [
          455.0,
          219.0
        ],
        "cheeks": [
          389,
          476,
          230
        ]
      }
    },
    "kuraudo": {
      "box": [
        357,
        25,
        553,
        221
      ],
      "box_exact": [
        357.17,
        25.33,
        552.83,
        220.98
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 455.0,
        "eye_y": 107.5,
        "w": 90,
        "eye_l": [
          443.0,
          98.0
        ],
        "eye_r": [
          487.0,
          117.0
        ],
        "cheeks": [
          410,
          500,
          118
        ]
      }
    },
    "sumi": {
      "box": [
        344,
        118,
        536,
        309
      ],
      "box_exact": [
        344.35,
        117.65,
        535.65,
        308.96
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 440.0,
        "eye_y": 198.0,
        "w": 88,
        "eye_l": [
          410.0,
          200.0
        ],
        "eye_r": [
          454.0,
          196.0
        ],
        "cheeks": [
          396,
          484,
          208
        ]
      }
    },
    "salaryman": {
      "box": [
        317,
        39,
        558,
        280
      ],
      "box_exact": [
        316.85,
        39.15,
        558.15,
        280.46
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 437.5,
        "eye_y": 140.5,
        "w": 111,
        "eye_l": [
          405.0,
          143.0
        ],
        "eye_r": [
          447.0,
          138.0
        ],
        "cheeks": [
          382,
          493,
          155
        ]
      }
    }
  },
  "new": {
    "hajime": {
      "box": [
        374,
        99,
        582,
        308
      ],
      "box_exact": [
        373.65,
        98.85,
        582.35,
        307.54
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 478.0,
        "eye_y": 186.5,
        "w": 96,
        "eye_l": [
          459.0,
          179.0
        ],
        "eye_r": [
          508.0,
          194.0
        ],
        "cheeks": [
          430,
          526,
          202
        ]
      }
    },
    "hiyori": {
      "box": [
        426,
        208,
        600,
        382
      ],
      "box_exact": [
        426.04,
        208.46,
        599.96,
        382.37
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 513.0,
        "eye_y": 281.5,
        "w": 80,
        "eye_l": [
          482.0,
          289.0
        ],
        "eye_r": [
          522.0,
          274.0
        ],
        "cheeks": [
          473,
          553,
          298
        ]
      }
    },
    "samechan": {
      "box": [
        334,
        114,
        589,
        369
      ],
      "box_exact": [
        334.33,
        114.17,
        588.67,
        368.52
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 461.5,
        "eye_y": 221.0,
        "w": 117,
        "eye_l": [
          430.0,
          233.0
        ],
        "eye_r": [
          487.0,
          209.0
        ],
        "cheeks": [
          403,
          520,
          235
        ]
      }
    },
    "tsumugi": {
      "box": [
        321,
        348,
        539,
        565
      ],
      "box_exact": [
        321.3,
        347.7,
        538.7,
        565.09
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 430,
        "eye_y": 439,
        "w": 100,
        "eye_l": [
          401,
          445
        ],
        "eye_r": [
          459,
          433
        ],
        "cheeks": [
          380,
          480,
          454
        ]
      }
    },
    "ageha": {
      "box": [
        386,
        256,
        575,
        445
      ],
      "box_exact": [
        385.93,
        255.57,
        575.07,
        444.7
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 480.5,
        "eye_y": 335.0,
        "w": 87,
        "eye_l": [
          453.0,
          342.0
        ],
        "eye_r": [
          504.0,
          328.0
        ],
        "cheeks": [
          437,
          524,
          360
        ]
      }
    },
    "adam": {
      "box": [
        338,
        91,
        527,
        280
      ],
      "box_exact": [
        337.93,
        91.07,
        527.07,
        280.2
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 432.5,
        "eye_y": 170.5,
        "w": 87,
        "eye_l": [
          404.0,
          171.0
        ],
        "eye_r": [
          454.0,
          170.0
        ],
        "cheeks": [
          389,
          476,
          185
        ]
      }
    },
    "kuraudo": {
      "box": [
        367,
        82,
        559,
        273
      ],
      "box_exact": [
        367.35,
        82.15,
        558.65,
        273.46
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 463.0,
        "eye_y": 162.5,
        "w": 88,
        "eye_l": [
          449.0,
          155.0
        ],
        "eye_r": [
          493.0,
          170.0
        ],
        "cheeks": [
          419,
          507,
          177
        ]
      }
    },
    "sumi": {
      "box": [
        321,
        78,
        521,
        278
      ],
      "box_exact": [
        321.0,
        78.5,
        521.0,
        278.5
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 421.0,
        "eye_y": 162.5,
        "w": 92,
        "eye_l": [
          394.0,
          165.0
        ],
        "eye_r": [
          440.0,
          160.0
        ],
        "cheeks": [
          375,
          467,
          176
        ]
      }
    },
    "salaryman": {
      "box": [
        317,
        39,
        558,
        280
      ],
      "box_exact": [
        316.85,
        39.15,
        558.15,
        280.46
      ],
      "src": [
        896,
        1200
      ],
      "face": {
        "cx": 437.5,
        "eye_y": 140.5,
        "w": 111,
        "eye_l": [
          405.0,
          143.0
        ],
        "eye_r": [
          447.0,
          138.0
        ],
        "cheeks": [
          382,
          493,
          155
        ]
      }
    }
  }
};

/** Measured standing-portrait crops for the 24 TRPG scenario NPCs. */
export const NPC_FRAMES = {
  "bernard": {
    "box": [
      345,
      62,
      549,
      266
    ],
    "box_exact": [
      344.83,
      61.67,
      549.17,
      266.02
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 447.0,
      "eye_y": 147.5,
      "w": 94,
      "eye_l": [
        432.0,
        146.0
      ],
      "eye_r": [
        472.0,
        149.0
      ],
      "cheeks": [
        400,
        494,
        165
      ]
    }
  },
  "eru": {
    "box": [
      346,
      73,
      532,
      260
    ],
    "box_exact": [
      345.52,
      73.48,
      532.48,
      260.43
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 439.0,
      "eye_y": 152.0,
      "w": 86,
      "eye_l": [
        424.0,
        152.0
      ],
      "eye_r": [
        462.0,
        152.0
      ],
      "cheeks": [
        396,
        482,
        168
      ]
    }
  },
  "far_town_child": {
    "box": [
      325,
      116,
      581,
      373
    ],
    "box_exact": [
      324.74,
      116.26,
      581.26,
      372.78
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 453.0,
      "eye_y": 224.0,
      "w": 118,
      "eye_l": [
        432.0,
        222.0
      ],
      "eye_r": [
        482.0,
        226.0
      ],
      "cheeks": [
        394,
        512,
        240
      ]
    }
  },
  "fisher_boss": {
    "box": [
      336,
      47,
      544,
      256
    ],
    "box_exact": [
      335.65,
      47.35,
      544.35,
      256.04
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 440.0,
      "eye_y": 135.0,
      "w": 96,
      "eye_l": [
        426.0,
        134.0
      ],
      "eye_r": [
        466.0,
        136.0
      ],
      "cheeks": [
        392,
        488,
        155
      ]
    }
  },
  "gilbert": {
    "box": [
      359,
      64,
      555,
      259
    ],
    "box_exact": [
      359.17,
      63.83,
      554.83,
      259.48
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 457.0,
      "eye_y": 146.0,
      "w": 90,
      "eye_l": [
        442.0,
        146.0
      ],
      "eye_r": [
        481.0,
        146.0
      ],
      "cheeks": [
        412,
        502,
        165
      ]
    }
  },
  "golem": {
    "box": [
      320,
      32,
      580,
      293
    ],
    "box_exact": [
      319.57,
      32.43,
      580.43,
      293.3
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 450.0,
      "eye_y": 142.0,
      "w": 120,
      "eye_l": [
        424.0,
        142.0
      ],
      "eye_r": [
        476.0,
        142.0
      ],
      "cheeks": [
        390,
        510,
        160
      ]
    }
  },
  "gordon": {
    "box": [
      344,
      50,
      544,
      250
    ],
    "box_exact": [
      344.0,
      50.5,
      544.0,
      250.5
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 444.0,
      "eye_y": 134.5,
      "w": 92,
      "eye_l": [
        430.0,
        135.0
      ],
      "eye_r": [
        468.0,
        134.0
      ],
      "cheeks": [
        398,
        490,
        152
      ]
    }
  },
  "kon": {
    "box": [
      244,
      143,
      562,
      460
    ],
    "box_exact": [
      244.3,
      142.7,
      561.7,
      460.09
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 403.0,
      "eye_y": 276.0,
      "w": 146,
      "eye_l": [
        360.0,
        276.0
      ],
      "eye_r": [
        442.0,
        276.0
      ],
      "cheeks": [
        330,
        476,
        290
      ]
    }
  },
  "lighthouse_keeper": {
    "box": [
      384,
      76,
      570,
      263
    ],
    "box_exact": [
      383.52,
      75.98,
      570.48,
      262.93
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 477.0,
      "eye_y": 154.5,
      "w": 86,
      "eye_l": [
        472.0,
        154.0
      ],
      "eye_r": [
        508.0,
        155.0
      ],
      "cheeks": [
        434,
        520,
        168
      ]
    }
  },
  "lira": {
    "box": [
      343,
      103,
      547,
      308
    ],
    "box_exact": [
      342.83,
      103.17,
      547.17,
      307.52
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 445.0,
      "eye_y": 189.0,
      "w": 94,
      "eye_l": [
        424.0,
        190.0
      ],
      "eye_r": [
        468.0,
        188.0
      ],
      "cheeks": [
        398,
        492,
        204
      ]
    }
  },
  "maruta": {
    "box": [
      320,
      66,
      520,
      266
    ],
    "box_exact": [
      320.0,
      66.0,
      520.0,
      266.0
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 420.0,
      "eye_y": 150.0,
      "w": 92,
      "eye_l": [
        404.0,
        148.0
      ],
      "eye_r": [
        442.0,
        152.0
      ],
      "cheeks": [
        374,
        466,
        168
      ]
    }
  },
  "meru": {
    "box": [
      339,
      100,
      557,
      317
    ],
    "box_exact": [
      339.3,
      99.7,
      556.7,
      317.09
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 448.0,
      "eye_y": 191.0,
      "w": 100,
      "eye_l": [
        428.0,
        190.0
      ],
      "eye_r": [
        472.0,
        192.0
      ],
      "cheeks": [
        398,
        498,
        206
      ]
    }
  },
  "mina": {
    "box": [
      337,
      98,
      615,
      376
    ],
    "box_exact": [
      336.87,
      98.13,
      615.13,
      376.39
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 476.0,
      "eye_y": 215.0,
      "w": 128,
      "eye_l": [
        442.0,
        215.0
      ],
      "eye_r": [
        500.0,
        215.0
      ],
      "cheeks": [
        412,
        540,
        232
      ]
    }
  },
  "mira": {
    "box": [
      401,
      78,
      583,
      261
    ],
    "box_exact": [
      400.7,
      78.3,
      583.3,
      260.91
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 492.0,
      "eye_y": 155.0,
      "w": 84,
      "eye_l": [
        474.0,
        156.0
      ],
      "eye_r": [
        514.0,
        154.0
      ],
      "cheeks": [
        450,
        534,
        174
      ]
    }
  },
  "mirute": {
    "box": [
      366,
      72,
      552,
      259
    ],
    "box_exact": [
      365.52,
      72.48,
      552.48,
      259.43
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 459.0,
      "eye_y": 151.0,
      "w": 86,
      "eye_l": [
        442.0,
        150.0
      ],
      "eye_r": [
        482.0,
        152.0
      ],
      "cheeks": [
        416,
        502,
        168
      ]
    }
  },
  "miton": {
    "box": [
      340,
      141,
      732,
      532
    ],
    "box_exact": [
      340.35,
      140.65,
      731.65,
      531.96
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 536.0,
      "eye_y": 305.0,
      "w": 180,
      "eye_l": [
        494.0,
        306.0
      ],
      "eye_r": [
        594.0,
        304.0
      ],
      "cheeks": [
        446,
        626,
        326
      ]
    }
  },
  "moya": {
    "box": [
      337,
      143,
      607,
      412
    ],
    "box_exact": [
      337.22,
      142.78,
      606.78,
      412.35
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 472.0,
      "eye_y": 256.0,
      "w": 124,
      "eye_l": [
        448.0,
        256.0
      ],
      "eye_r": [
        508.0,
        256.0
      ],
      "cheeks": [
        410,
        534,
        274
      ]
    }
  },
  "navi": {
    "box": [
      167,
      48,
      563,
      443
    ],
    "box_exact": [
      167.17,
      47.83,
      562.83,
      443.48
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 365.0,
      "eye_y": 214.0,
      "w": 182,
      "eye_l": [
        332.0,
        214.0
      ],
      "eye_r": [
        414.0,
        214.0
      ],
      "cheeks": [
        274,
        456,
        226
      ]
    }
  },
  "okiku": {
    "box": [
      347,
      73,
      565,
      290
    ],
    "box_exact": [
      347.3,
      72.7,
      564.7,
      290.09
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 456.0,
      "eye_y": 164.0,
      "w": 100,
      "eye_l": [
        444.0,
        162.0
      ],
      "eye_r": [
        488.0,
        166.0
      ],
      "cheeks": [
        406,
        506,
        182
      ]
    }
  },
  "oru": {
    "box": [
      356,
      68,
      548,
      259
    ],
    "box_exact": [
      356.35,
      67.65,
      547.65,
      258.96
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 452.0,
      "eye_y": 148.0,
      "w": 88,
      "eye_l": [
        438.0,
        148.0
      ],
      "eye_r": [
        478.0,
        148.0
      ],
      "cheeks": [
        408,
        496,
        166
      ]
    }
  },
  "photo_grandpa": {
    "box": [
      383,
      64,
      623,
      303
    ],
    "box_exact": [
      383.43,
      63.57,
      622.57,
      302.7
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 503.0,
      "eye_y": 164.0,
      "w": 110,
      "eye_l": [
        486.0,
        162.0
      ],
      "eye_r": [
        534.0,
        166.0
      ],
      "cheeks": [
        448,
        558,
        182
      ]
    }
  },
  "purizuma": {
    "box": [
      329,
      83,
      547,
      300
    ],
    "box_exact": [
      329.3,
      82.7,
      546.7,
      300.09
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 438.0,
      "eye_y": 174.0,
      "w": 100,
      "eye_l": [
        414.0,
        174.0
      ],
      "eye_r": [
        462.0,
        174.0
      ],
      "cheeks": [
        388,
        488,
        190
      ]
    }
  },
  "toneriko": {
    "box": [
      348,
      84,
      556,
      293
    ],
    "box_exact": [
      347.65,
      84.35,
      556.35,
      293.04
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 452.0,
      "eye_y": 172.0,
      "w": 96,
      "eye_l": [
        432.0,
        171.0
      ],
      "eye_r": [
        478.0,
        173.0
      ],
      "cheeks": [
        404,
        500,
        188
      ]
    }
  },
  "valerio": {
    "box": [
      331,
      87,
      513,
      270
    ],
    "box_exact": [
      330.7,
      87.3,
      513.3,
      269.91
    ],
    "src": [
      896,
      1200
    ],
    "face": {
      "cx": 422.0,
      "eye_y": 164.0,
      "w": 84,
      "eye_l": [
        400.0,
        164.0
      ],
      "eye_r": [
        436.0,
        164.0
      ],
      "cheeks": [
        380,
        464,
        180
      ]
    }
  }
};

/** Additional TRPG cast/regulars measured with the same FACE_FRAC/EYE_Y spec (kept outside PORTRAIT_FRAMES.new keys). */
export const EXTRA_PORTRAIT_FRAMES = {
  "classic": {
    "sai": {
      "box": [362, 24, 551, 213],
      "box_exact": [361.93, 23.57, 551.07, 212.7],
      "src": [896, 1200],
      "face": { "cx": 456.5, "eye_y": 103.0, "w": 87, "eye_l": [443.0, 98.0], "eye_r": [490.0, 108.0], "cheeks": [413, 500, 115] }
    },
    "regulara": {
      "box": [339, 74, 517, 252],
      "box_exact": [338.87, 73.63, 517.13, 251.89],
      "src": [896, 1200],
      "face": { "cx": 428.0, "eye_y": 148.5, "w": 82, "eye_l": [399.0, 150.0], "eye_r": [438.0, 147.0], "cheeks": [387, 469, 169] }
    },
    "regularb": {
      "box": [382, 91, 527, 236],
      "box_exact": [381.67, 90.83, 527.33, 236.48],
      "src": [896, 1200],
      "face": { "cx": 454.5, "eye_y": 152.0, "w": 67, "eye_l": [426.0, 157.0], "eye_r": [469.0, 147.0], "cheeks": [421, 488, 169] }
    }
  },
  "new": {
    "sai": {
      "box": [394, 82, 553, 241],
      "box_exact": [394.15, 81.85, 552.85, 240.54],
      "src": [896, 1200],
      "face": { "cx": 473.5, "eye_y": 148.5, "w": 73, "eye_l": [460.0, 143.0], "eye_r": [501.0, 154.0], "cheeks": [437, 510, 162] }
    },
    "regulara": {
      "box": [339, 74, 517, 252],
      "box_exact": [338.87, 73.63, 517.13, 251.89],
      "src": [896, 1200],
      "face": { "cx": 428.0, "eye_y": 148.5, "w": 82, "eye_l": [399.0, 150.0], "eye_r": [438.0, 147.0], "cheeks": [387, 469, 169] }
    },
    "regularb": {
      "box": [382, 91, 527, 236],
      "box_exact": [381.67, 90.83, 527.33, 236.48],
      "src": [896, 1200],
      "face": { "cx": 454.5, "eye_y": 152.0, "w": 67, "eye_l": [426.0, 157.0], "eye_r": [469.0, 147.0], "cheeks": [421, 488, 169] }
    }
  }
};

/** Per-expression [dx, dy] head-center offset in 896x1200 pixels relative to "normal". */
export const PORTRAIT_FACE_SHIFTS = {
  "classic": {
    "adam": { "intense": [-2, -2], "serious": [16, 1], "smile": [-16, -4], "surprise": [6, -3] },
    "ageha": { "serious": [1, 2], "smile": [-10, 3], "surprise": [1, -1] },
    "hajime": { "excited": [-34, -5], "sad": [-4, 10], "serious": [-9, 0], "smile": [-14, -6], "smug": [-31, -6], "surprise": [-12, -2] },
    "hiyori": { "sad": [-3, 1], "serious": [3, 2], "surprise": [2, -1] },
    "kuraudo": { "sad": [8, 0], "serious": [1, 4], "smile": [-4, 5] },
    "sai": { "serious": [-3, 2], "smile": [3, 3], "thinking": [-3, 2] },
    "samechan": { "excited": [-6, -8], "serious": [1, 3], "smile": [-7, 0], "surprise": [-4, -3], "ventriloquism": [7, 3] },
    "sumi": { "serious": [-11, -1], "surprise": [3, 1] },
    "tsumugi": { "bow": [-14, -1], "evil": [-22, -1], "sad": [-29, 10], "serious": [-2, 4], "smile": [-16, -3], "surprise": [6, 3] }
  },
  "new": {
    "adam": { "intense": [-6, 1], "serious": [16, -1], "smile": [-19, -3] },
    "ageha": { "sad": [2, 2], "serious": [1, 1] },
    "hajime": { "sad": [9, 2], "serious": [-2, 1], "smile": [-4, -1] },
    "hiyori": { "sad": [2, 2], "serious": [1, 2], "smile": [5, 2], "surprise": [5, 1] },
    "kuraudo": { "sad": [14, -2], "serious": [0, 3] },
    "sai": { "serious": [-4, 0], "smile": [-3, 3], "thinking": [0, 2] },
    "samechan": { "serious": [3, 0], "surprise": [-8, 0], "ventriloquism": [11, 2] },
    "sumi": { "serious": [2, 1], "smile": [-4, -4], "thinking": [-7, 2] },
    "tsumugi": { "bow": [-1, -24] }
  }
};
