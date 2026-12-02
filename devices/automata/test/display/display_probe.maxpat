{
 "patcher": {
  "fileversion": 1,
  "appversion": {
   "major": 9,
   "minor": 2,
   "revision": 0,
   "architecture": "x64",
   "modernui": 1
  },
  "classnamespace": "box",
  "rect": [
   40.0,
   80.0,
   700.0,
   250.0
  ],
  "openinpresentation": 1,
  "boxes": [
   {
    "box": {
     "id": "obj-1",
     "maxclass": "v8ui",
     "filename": "ad_disp_runs.js",
     "embed": 0,
     "border": 0,
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "parameter_enable": 0,
     "patching_rect": [
      600.0,
      400.0,
      160.0,
      160.0
     ],
     "presentation": 1,
     "presentation_rect": [
      10.0,
      30.0,
      160.0,
      160.0
     ],
     "textfile": {
      "filename": "ad_disp_runs.js",
      "flags": 0,
      "embed": 0,
      "autowatch": 0
     }
    }
   },
   {
    "box": {
     "id": "obj-2",
     "maxclass": "v8ui",
     "filename": "ad_disp_image.js",
     "embed": 0,
     "border": 0,
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "parameter_enable": 0,
     "patching_rect": [
      780.0,
      400.0,
      160.0,
      160.0
     ],
     "presentation": 1,
     "presentation_rect": [
      180.0,
      30.0,
      160.0,
      160.0
     ],
     "textfile": {
      "filename": "ad_disp_image.js",
      "flags": 0,
      "embed": 0,
      "autowatch": 0
     }
    }
   },
   {
    "box": {
     "id": "obj-3",
     "maxclass": "v8ui",
     "filename": "ad_disp_image.js",
     "embed": 0,
     "border": 0,
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "parameter_enable": 0,
     "patching_rect": [
      960.0,
      400.0,
      160.0,
      160.0
     ],
     "presentation": 1,
     "presentation_rect": [
      350.0,
      30.0,
      160.0,
      160.0
     ],
     "textfile": {
      "filename": "ad_disp_image.js",
      "flags": 0,
      "embed": 0,
      "autowatch": 0
     }
    }
   },
   {
    "box": {
     "id": "obj-4",
     "maxclass": "jit.pwindow",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "jit_matrix",
      ""
     ],
     "patching_rect": [
      1140.0,
      440.0,
      160.0,
      160.0
     ],
     "presentation": 1,
     "presentation_rect": [
      520.0,
      30.0,
      160.0,
      160.0
     ],
     "interp": 0,
     "sync": 1
    }
   },
   {
    "box": {
     "id": "obj-5",
     "maxclass": "live.numbox",
     "varname": "probe_rate",
     "fontname": "Ableton Sans Medium",
     "fontsize": 9.5,
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "",
      "float"
     ],
     "parameter_enable": 1,
     "patching_rect": [
      600.0,
      640.0,
      112.0,
      16.0
     ],
     "presentation": 1,
     "presentation_rect": [
      10.0,
      200.0,
      112.0,
      16.0
     ],
     "jspainterfile": "ad_paint_row.js",
     "saved_attribute_attributes": {
      "valueof": {
       "parameter_longname": "Probe Rate",
       "parameter_shortname": "Rate",
       "parameter_type": 0,
       "parameter_initial_enable": 1,
       "parameter_initial": [
        8.0
       ],
       "parameter_unitstyle": 1,
       "parameter_modmode": 2,
       "parameter_linknames": 0,
       "parameter_mmin": 0.0,
       "parameter_mmax": 100.0,
       "parameter_info": "Display probe: a painted value row.",
       "parameter_annotation_name": "Probe Rate"
      }
     },
     "annotation": "Display probe: a painted value row.",
     "annotation_name": "Probe Rate"
    }
   },
   {
    "box": {
     "id": "obj-6",
     "maxclass": "live.text",
     "varname": "probe_clock",
     "fontname": "Ableton Sans Medium",
     "fontsize": 9.5,
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "",
      ""
     ],
     "parameter_enable": 1,
     "patching_rect": [
      600.0,
      670.0,
      112.0,
      16.0
     ],
     "presentation": 1,
     "presentation_rect": [
      10.0,
      216.0,
      112.0,
      16.0
     ],
     "jspainterfile": "ad_paint_row.js",
     "outputmode": 1,
     "mode": 1,
     "text": "Free",
     "texton": "Sync",
     "saved_attribute_attributes": {
      "valueof": {
       "parameter_longname": "Probe Clock",
       "parameter_shortname": "Clock",
       "parameter_type": 2,
       "parameter_initial_enable": 1,
       "parameter_initial": [
        0
       ],
       "parameter_unitstyle": 1,
       "parameter_modmode": 4,
       "parameter_linknames": 0,
       "parameter_enum": [
        "Off",
        "On"
       ],
       "parameter_mmax": 1,
       "parameter_info": "Display probe: a painted two-state word.",
       "parameter_annotation_name": "Probe Clock"
      }
     },
     "annotation": "Display probe: a painted two-state word.",
     "annotation_name": "Probe Clock"
    }
   },
   {
    "box": {
     "id": "obj-7",
     "maxclass": "comment",
     "text": "(a) v8ui runs",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      10.0,
      808.0,
      160.0,
      20.0
     ],
     "presentation": 1,
     "presentation_rect": [
      10.0,
      8.0,
      160.0,
      20.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-8",
     "maxclass": "comment",
     "text": "(b1) v8ui Image setpixel",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      180.0,
      808.0,
      160.0,
      20.0
     ],
     "presentation": 1,
     "presentation_rect": [
      180.0,
      8.0,
      160.0,
      20.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-9",
     "maxclass": "comment",
     "text": "(b2) v8ui Image from matrix",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      350.0,
      808.0,
      160.0,
      20.0
     ],
     "presentation": 1,
     "presentation_rect": [
      350.0,
      8.0,
      160.0,
      20.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-10",
     "maxclass": "comment",
     "text": "(c) jit.pwindow",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      520.0,
      808.0,
      160.0,
      20.0
     ],
     "presentation": 1,
     "presentation_rect": [
      520.0,
      8.0,
      160.0,
      20.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-11",
     "maxclass": "comment",
     "text": "painted rows (live.numbox, live.text)",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      130.0,
      1007.0,
      300.0,
      20.0
     ],
     "presentation": 1,
     "presentation_rect": [
      130.0,
      207.0,
      300.0,
      20.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-12",
     "maxclass": "newobj",
     "text": "buffer~ ad_seed @samps 160 2",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      300.0,
      196.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-13",
     "maxclass": "newobj",
     "text": "buffer~ ad_pub @samps 6144000 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      330.0,
      217.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-14",
     "maxclass": "newobj",
     "text": "buffer~ ad_head @samps 16 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      360.0,
      189.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-15",
     "maxclass": "newobj",
     "text": "buffer~ ad_b1 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      420.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-16",
     "maxclass": "newobj",
     "text": "buffer~ ad_b2 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      450.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-17",
     "maxclass": "newobj",
     "text": "buffer~ ad_b3 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      480.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-18",
     "maxclass": "newobj",
     "text": "buffer~ ad_b4 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      510.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-19",
     "maxclass": "newobj",
     "text": "buffer~ ad_b5 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      540.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-20",
     "maxclass": "newobj",
     "text": "buffer~ ad_b6 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      570.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-21",
     "maxclass": "newobj",
     "text": "buffer~ ad_b7 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      1200.0,
      600.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-22",
     "maxclass": "newobj",
     "text": "buffer~ ad_eng0 @samps 1664000 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      390.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-23",
     "maxclass": "newobj",
     "text": "buffer~ ad_eh0 @samps 16 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      420.0,
      182.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-24",
     "maxclass": "newobj",
     "text": "buffer~ ad_eng1 @samps 1664000 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      450.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-25",
     "maxclass": "newobj",
     "text": "buffer~ ad_eh1 @samps 16 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      480.0,
      182.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-26",
     "maxclass": "newobj",
     "text": "buffer~ ad_eng2 @samps 1664000 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      510.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-27",
     "maxclass": "newobj",
     "text": "buffer~ ad_eh2 @samps 16 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      540.0,
      182.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-28",
     "maxclass": "newobj",
     "text": "buffer~ ad_eng3 @samps 1664000 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      570.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-29",
     "maxclass": "newobj",
     "text": "buffer~ ad_eh3 @samps 16 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      420.0,
      600.0,
      182.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-30",
     "maxclass": "newobj",
     "text": "buffer~ ad_f1 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      420.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-31",
     "maxclass": "newobj",
     "text": "buffer~ ad_f2 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      450.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-32",
     "maxclass": "newobj",
     "text": "buffer~ ad_f3 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      480.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-33",
     "maxclass": "newobj",
     "text": "buffer~ ad_f4 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      510.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-34",
     "maxclass": "newobj",
     "text": "buffer~ ad_f5 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      540.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-35",
     "maxclass": "newobj",
     "text": "buffer~ ad_f6 @samps 32 1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "float",
      "bang"
     ],
     "patching_rect": [
      800.0,
      570.0,
      175.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-36",
     "maxclass": "newobj",
     "text": "v8 ad_probe.js",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      30.0,
      520.0,
      98.0,
      22.0
     ],
     "filename": "ad_probe.js",
     "saved_object_attributes": {
      "embed": 0,
      "parameter_enable": 0
     },
     "textfile": {
      "filename": "ad_probe.js",
      "flags": 0,
      "embed": 0,
      "autowatch": 0
     }
    }
   },
   {
    "box": {
     "id": "obj-37",
     "maxclass": "newobj",
     "text": "route runs setpixel matrix pwindow numbox text dspdriver dspstart dspoff done eng f3 f5",
     "numinlets": 14,
     "numoutlets": 14,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      ""
     ],
     "patching_rect": [
      30.0,
      560.0,
      609.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-38",
     "maxclass": "newobj",
     "text": "v8 ad_disp_matrix.js",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      1140.0,
      400.0,
      140.0,
      22.0
     ],
     "filename": "ad_disp_matrix.js",
     "saved_object_attributes": {
      "embed": 0,
      "parameter_enable": 0
     },
     "textfile": {
      "filename": "ad_disp_matrix.js",
      "flags": 0,
      "embed": 0,
      "autowatch": 0
     }
    }
   },
   {
    "box": {
     "id": "obj-39",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_engine_v0 @seedl ad_seed @pub ad_eng0 @head ad_eh0",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "signal",
      "signal"
     ],
     "patching_rect": [
      30.0,
      300.0,
      462.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-40",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_engine_v1 @seedl ad_seed @pub ad_eng1 @head ad_eh1",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "signal",
      "signal"
     ],
     "patching_rect": [
      30.0,
      330.0,
      462.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-41",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_engine_v2 @seedl ad_seed @pub ad_eng2 @head ad_eh2",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "signal",
      "signal"
     ],
     "patching_rect": [
      30.0,
      360.0,
      462.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-42",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_engine_v3 @seedl ad_seed @pub ad_eng3 @head ad_eh3",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "signal",
      "signal"
     ],
     "patching_rect": [
      30.0,
      390.0,
      462.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-43",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_history @fb ad_f1",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      420.0,
      266.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-44",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_firstblock @fb ad_f2",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      450.0,
      287.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-45",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_param @fb ad_f3",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      480.0,
      252.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-46",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_elapsed @fb ad_f4",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      510.0,
      266.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-47",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_request @fb ad_f5",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      540.0,
      266.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-48",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_fact_nested @fb ad_f6",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1000.0,
      570.0,
      259.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-49",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_b4 @fb ad_b1 @seedl ad_seed",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      420.0,
      329.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-50",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_b5 @fb ad_b2 @seedl ad_seed",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      450.0,
      329.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-51",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_b6 @fb ad_b3 @seedl ad_seed",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      480.0,
      329.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-52",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_b7 @fb ad_b4 @seedl ad_seed",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      510.0,
      329.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-53",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_s1 @fb ad_b5",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      540.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-54",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_s3 @fb ad_b6",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      570.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-55",
     "maxclass": "newobj",
     "text": "gen~ @gen probe_bis_s4 @fb ad_b7",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "signal"
     ],
     "patching_rect": [
      1400.0,
      600.0,
      224.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-56",
     "maxclass": "message",
     "text": "; dsp setdriver NonRealTime",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      30.0,
      620.0,
      189.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-57",
     "maxclass": "message",
     "text": "; dsp start",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      200.0,
      620.0,
      77.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-58",
     "maxclass": "message",
     "text": "; dsp stop; dsp setdriver \"Core Audio\"",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      300.0,
      650.0,
      266.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-59",
     "maxclass": "message",
     "text": "; dsp stop; dsp setdriver \"Core Audio\"; max clean; max quit",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      30.0,
      660.0,
      413.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-60",
     "maxclass": "newobj",
     "text": "dspstate~",
     "numinlets": 1,
     "numoutlets": 4,
     "outlettype": [
      "int",
      "float",
      "int",
      "int"
     ],
     "patching_rect": [
      200.0,
      460.0,
      63.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-61",
     "maxclass": "newobj",
     "text": "prepend dspstate",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      200.0,
      490.0,
      112.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-62",
     "maxclass": "newobj",
     "text": "prepend dspsr",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      330.0,
      490.0,
      91.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-63",
     "maxclass": "newobj",
     "text": "loadbang",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      "bang"
     ],
     "patching_rect": [
      30.0,
      30.0,
      60.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-64",
     "maxclass": "newobj",
     "text": "t b b",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "bang",
      "bang"
     ],
     "patching_rect": [
      30.0,
      60.0,
      60.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-65",
     "maxclass": "message",
     "text": "seedrows 12 49 70 107 131 157, seedcols 13 38 66 85 117 145, pubinfo 1000 240, pubsum 0 30998, pubsum 239 27322, names ad_pub ad_head ad_seed",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      300.0,
      100.0,
      500.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-66",
     "maxclass": "message",
     "text": "start",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      30.0,
      100.0,
      60.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-67",
     "maxclass": "newobj",
     "text": "delay 230000",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      "bang"
     ],
     "patching_rect": [
      600.0,
      30.0,
      84.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-68",
     "maxclass": "newobj",
     "text": "t b b",
     "numinlets": 1,
     "numoutlets": 2,
     "outlettype": [
      "bang",
      "bang"
     ],
     "patching_rect": [
      600.0,
      60.0,
      60.0,
      22.0
     ]
    }
   },
   {
    "box": {
     "id": "obj-69",
     "maxclass": "message",
     "text": "safety",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      700.0,
      90.0,
      60.0,
      22.0
     ]
    }
   }
  ],
  "lines": [
   {
    "patchline": {
     "source": [
      "obj-36",
      0
     ],
     "destination": [
      "obj-37",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      0
     ],
     "destination": [
      "obj-1",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      1
     ],
     "destination": [
      "obj-2",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      2
     ],
     "destination": [
      "obj-3",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      3
     ],
     "destination": [
      "obj-38",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      4
     ],
     "destination": [
      "obj-5",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      5
     ],
     "destination": [
      "obj-6",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      6
     ],
     "destination": [
      "obj-56",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      7
     ],
     "destination": [
      "obj-57",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      8
     ],
     "destination": [
      "obj-58",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      9
     ],
     "destination": [
      "obj-59",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      10
     ],
     "destination": [
      "obj-39",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      10
     ],
     "destination": [
      "obj-40",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      10
     ],
     "destination": [
      "obj-41",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      10
     ],
     "destination": [
      "obj-42",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      11
     ],
     "destination": [
      "obj-45",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-37",
      12
     ],
     "destination": [
      "obj-47",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-38",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-60",
      0
     ],
     "destination": [
      "obj-61",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-60",
      1
     ],
     "destination": [
      "obj-62",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-61",
      0
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-62",
      0
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-63",
      0
     ],
     "destination": [
      "obj-64",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-64",
      1
     ],
     "destination": [
      "obj-65",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-65",
      0
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-64",
      0
     ],
     "destination": [
      "obj-66",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-66",
      0
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-63",
      0
     ],
     "destination": [
      "obj-67",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-67",
      0
     ],
     "destination": [
      "obj-68",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-68",
      1
     ],
     "destination": [
      "obj-69",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-69",
      0
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-68",
      0
     ],
     "destination": [
      "obj-59",
      0
     ]
    }
   }
  ]
 }
}
