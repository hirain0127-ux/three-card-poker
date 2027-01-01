"""What each theme's own glove looks like, and which original leads.

lead   the original (slide = 往右咪, landscape = 橫咪) whose finger caps and
       colour every pose follows, with the reason.
cap    how far the lead's finger cap is laid over the other original's thumbs
       (px from the tip, None = the two originals already agree).
cover  where the palm skin of the new right hands is taken from.
whole  True when the pattern runs over the whole glove as one drawing (web,
       armour, wraps): the palm is carried over in one piece, not pieced.
emblem outline on the slide original of what sits on the back of the hand.
grain  extra leather grain for the original that is smoother than the lead.
"""
THEMES = {
    'doraemon': dict(emblem=(0, 930, 275, 1145), name='小叮噹', lead='slide', why='紅雙線是決策者定案的指線；沿用 v3c'),
    'pikachu': dict(emblem=(0, 850, 370, 1145), shift=(0, -22), name='皮卡丘', lead='slide', cover='slide', why='兩組指套相同；底色以往右咪為準'),
    'kitty': dict(emblem=[(8, 985), (20, 960), (22, 893), (60, 883), (95, 903), (128, 900), (133, 870), (180, 863), (205, 888), (240, 868), (260, 890), (290, 915), (290, 985), (314, 993), (314, 1050), (290, 1088), (250, 1117), (140, 1137), (50, 1117), (23, 1085), (18, 1045), (8, 1040)], leather=[(195, 546), (243, 537), (303, 597), (344, 643), (388, 728), (423, 831), (430, 862), (335, 868), (322, 800), (300, 760), (259, 735), (226, 704), (204, 651)], name='HelloKitty', lead='landscape', cap=190, why='橫咪有完整的粉紅指套＋白線＋粉紅線，往右咪的食指也是這樣，只有拇指少了粉紅線'),
    'pikmin': dict(single=True, emblem=(60, 890, 240, 1116), skip=[(135, 1130), (172, 1074), (240, 1074), (240, 1130)], sleeve=(95, 30, [(0, 1116), (28, 1116), (75, 1184), (163, 1086)]), name='皮克敏', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'superman': dict(single=True, emblem=(0, 870, 320, 1102), skip=[(160, 1082), (330, 1082), (330, 1115), (141, 1115)], sleeve=(70, 14), name='超人', lead='slide', cap=268, cover='slide', why='往右咪整隻是同一種鱗紋，沒有多出來的拇指橫縫'),
    'captain': dict(emblem=(0, 840, 280, 1145), name='美國隊長', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'spiderman': dict(sleeve=(4, 3), depth=[(312, 870), (318, 905), (500, 870)], name='蜘蛛人', lead='landscape', whole=True, why='橫咪的網線和藍色側片最完整'),
    'batman': dict(emblem=[(18, 960), (50, 888), (110, 858), (200, 848), (250, 900), (264, 960), (257, 1040), (235, 1080), (200, 1102), (140, 1112), (60, 1092), (22, 1040)], name='蝙蝠俠', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'ironman': dict(sleeve=(4, 3), name='鋼鐵人', lead='landscape', whole=True, cap=150, why='橫咪的甲片、銀環和金護腕最完整'),
    'mickey': dict(emblem=(20, 890, 250, 1105), leather=[(195, 546), (243, 537), (303, 597), (344, 643), (388, 728), (404, 772), (285, 775), (262, 757), (226, 704), (204, 651)], name='米老鼠', lead='landscape', cap=175, why='橫咪是完整的白布手套（圓滾滾的袖口、單一條凸邊）'),
    'tmnt': dict(sleeve=(70, 20), depth=[(276, 745), (480, 785)], name='忍者龜', lead='landscape', whole=True, cap=215, why='橫咪有指甲、龜皮、藍綁帶和皮帶，最像忍者龜'),
    'mario': dict(emblem=(0, 840, 280, 1130), name='瑪利歐', lead='slide', cap=190, why='紅色指線只有往右咪有，最能代表瑪利歐'),
    'donald': dict(emblem=(10, 925, 200, 1135), name='唐老鴨', lead='landscape', cap=190, why='深藍指線和深藍水手袖口是同一套；往右咪的細藍邊線和單顆鈕扣橫咪都沒有'),
    'snoopy': dict(emblem=(0, 850, 330, 1135), hull=True, name='史努比', lead='slide', why='兩組指套相同；底色以往右咪為準'),
    'spongebob': dict(emblem=(60, 830, 210, 1150), name='海綿寶寶', lead='slide', cap=268, cover='slide', why='往右咪整隻都有海綿孔，橫咪的手指沒有孔'),
    'luigi': dict(emblem=(0, 840, 280, 1130), name='路易吉', lead='slide', cap=190, cover='slide', grain=.8, why='綠色指線只有往右咪有，最能代表路易吉'),
}
