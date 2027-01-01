"""What each theme's own glove looks like, and which original leads.

lead   the original (slide = 往右咪, landscape = 橫咪) whose finger caps and
       colour every pose follows, with the reason.
cap    how far the lead's finger cap is laid over the other original's thumbs
       (px from the tip, None = the two originals already agree).
cover  where the palm skin of the new right hands is taken from.
draw   the pattern runs over the whole glove and is drawn to fit the new hands:
       web, straps or armour (patterns.py); piece is the strap or plate it uses.
back   whether the two originals agree on the back of the hand, and what was done.
calm   only surface finer than this is pieced over the palm (px, blur radius).
emblem outline on the slide original of what sits on the back of the hand.
grain  extra leather grain for the original that is smoother than the lead.
even   the depth of grain all five pictures are settled to (left out: their median).
"""
THEMES = {
    'doraemon': dict(back='已核可的模板，不動', emblem=(0, 930, 275, 1145), name='小叮噹', lead='slide', why='紅雙線是決策者定案的指線；沿用 v3c'),
    'pikachu': dict(back='原圖不同：往右咪是圓頭條紋＋紅圓＋實心閃電，橫咪是方頭條紋＋外框閃電。以往右咪為準：圖案完整、閃電清楚，共用左手也用它；橫咪另存新版', emblem=(0, 850, 370, 1145), shift=(0, -22), name='皮卡丘', lead='slide', cover='slide', why='兩組指套相同；底色以往右咪為準'),
    'kitty': dict(back='兩組圖案相同，不用改', emblem=[(8, 985), (20, 960), (22, 893), (60, 883), (95, 903), (128, 900), (133, 870), (180, 863), (205, 888), (240, 868), (260, 890), (290, 915), (290, 985), (314, 993), (314, 1050), (290, 1088), (250, 1117), (140, 1137), (50, 1117), (23, 1085), (18, 1045), (8, 1040)], leather=[(195, 546), (243, 537), (303, 597), (344, 643), (388, 728), (423, 831), (430, 862), (335, 868), (322, 800), (300, 760), (259, 735), (226, 704), (204, 651)], calm=5, name='HelloKitty', lead='landscape', cap=190, why='橫咪有完整的粉紅指套＋白線＋粉紅線，往右咪的食指也是這樣，只有拇指少了粉紅線'),
    'pikmin': dict(back='兩組圖案相同，不用改', single=True, emblem=(60, 890, 240, 1116), skip=[(135, 1130), (172, 1074), (240, 1074), (240, 1130)], sleeve=(95, 30, [(0, 1116), (28, 1116), (75, 1184), (163, 1086)]), calm=5, name='皮克敏', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'superman': dict(back='兩組圖案相同，不用改', single=True, emblem=(0, 870, 320, 1102), skip=[(160, 1082), (330, 1082), (330, 1115), (141, 1115)], sleeve=(70, 14), name='超人', lead='slide', cap=268, cover='slide', why='往右咪整隻是同一種鱗紋，沒有多出來的拇指橫縫'),
    'captain': dict(back='兩組圖案相同，不用改', emblem=(0, 840, 280, 1145), calm=5, name='美國隊長', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'spiderman': dict(back='蜘蛛、網線、藍側片相同，不用改', sleeve=(4, 3), draw='web', emblem=(40, 835, 268, 1130), thick=7, single=True, calm=8,
                      leather={'landscape': [[(70, 400), (190, 420), (260, 520), (330, 610), (390, 700), (400, 780), (420, 900), (330, 900), (270, 740), (210, 650), (120, 520)]], 'slide': [[(330, 590), (420, 590), (400, 800), (370, 1080), (240, 1100), (255, 860), (290, 740)]]},
                      side=[(425, 690), (455, 740), (480, 820), (490, 900), (440, 900), (425, 780)], poses=['slide', 'landscape'], name='蜘蛛人', lead='landscape', why='橫咪的網線和藍色側片最完整'),
    'batman': dict(back='兩組圖案相同，不用改', emblem=[(18, 960), (50, 888), (110, 858), (200, 848), (250, 900), (264, 960), (257, 1040), (235, 1080), (200, 1102), (140, 1112), (60, 1092), (22, 1040)], calm=5, name='蝙蝠俠', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'ironman': dict(back='反應爐和甲片分法相同，不用改', sleeve=(4, 3), draw='armour', piece=('landscape', [(265, 620), (300, 670), (322, 715)], 44, (42, 136, 14, 90)), name='鋼鐵人', lead='landscape', cap=150, why='橫咪的甲片、銀環和金護腕最完整'),
    'mickey': dict(back='兩組圖案相同，不用改', emblem=(20, 890, 250, 1105), leather=[(195, 546), (243, 537), (303, 597), (344, 643), (388, 728), (404, 772), (285, 775), (262, 757), (226, 704), (204, 651)], calm=2.5, name='米老鼠', lead='landscape', cap=175, why='橫咪是完整的白布手套（圓滾滾的袖口、單一條凸邊）'),
    'tmnt': dict(even=5.936410427093506, back='原圖不同：往右咪的綁帶在手背交叉，橫咪整片纏滿連指根都包住。以往右咪為準：看得到龜皮和交叉綁帶，也能照樣延伸到新手；橫咪另存新版，皮帶和前臂綁帶保留', sleeve=(70, 20), draw='straps', stop=160, toned=[(350, 640), (400, 660), (425, 760), (300, 755), (315, 710)], piece=('slide', [(169, 1018), (254, 972), (344, 920), (429, 880)], 22, (4, 84, 0, 200)), calm=12,
                 leather={'landscape': [[(350, 640), (400, 660), (425, 760), (300, 755), (315, 710)]], 'slide': [[(315, 600), (415, 600), (410, 800), (400, 850), (320, 880), (255, 830), (255, 790), (300, 720)]]},
                 poses=['slide', 'landscape'], name='忍者龜', lead='landscape', cap=215, why='橫咪有指甲、龜皮、藍綁帶和皮帶，最像忍者龜'),
    'mario': dict(back='兩組圖案相同，不用改', emblem=(0, 840, 280, 1130), name='瑪利歐', lead='slide', cap=190, why='紅色指線只有往右咪有，最能代表瑪利歐'),
    'donald': dict(back='蝴蝶結相同；往右咪多出的鈕扣和細藍邊線前一版已拿掉', emblem=(10, 925, 200, 1135), calm=5, name='唐老鴨', lead='landscape', cap=190, why='深藍指線和深藍水手袖口是同一套；往右咪的細藍邊線和單顆鈕扣橫咪都沒有'),
    'snoopy': dict(back='原圖不同：往右咪是史努比的頭＋小黃鳥，橫咪只有一隻耳朵＋小黃鳥。以往右咪為準：看得出是史努比；橫咪另存新版', emblem=(0, 850, 330, 1135), hull=True, name='史努比', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'spongebob': dict(back='領帶相同；橫咪拇指以外幾乎沒有孔，照往右咪的孔洞密度補滿，另存新版', emblem=(60, 830, 210, 1150), calm=14, leather={'slide': [[(6, 880), (84, 870), (80, 1050), (90, 1130), (30, 1130), (10, 1000)], [(190, 870), (290, 900), (290, 1130), (200, 1130), (182, 1060)], [(350, 470), (400, 440), (480, 470), (470, 590), (430, 690), (310, 690)]]}, name='海綿寶寶', lead='slide', cap=268, cover='slide', why='往右咪整隻都有海綿孔，橫咪的手指沒有孔'),
    'luigi': dict(back='兩組圖案相同，不用改', emblem=(0, 840, 280, 1130), name='路易吉', lead='slide', cap=190, cover='slide', grain=.8, why='綠色指線只有往右咪有，最能代表路易吉'),
}
