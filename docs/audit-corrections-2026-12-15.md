# 審核修正清單 2026-12-15（AUDIT ONLY，未改任何 code/data）

定義：descending＝拉長底部最難；overall＝全程平均；ascending＝縮短頂部最難。信心 high/medium/low。
來源：`exercise-classification/wger-947-classification.csv`、`data/wger-exercises.json`、`C:\Users\admin\ookm-muscle-sim\docs\animation-contact-sheet-p1~p3.png`。

## A) 332 個 unclassified 分類表

分佈：ascending 28／descending 15／overall 152／仍 unclassified 137。
- 保留 unclassified 者＝伸展、活動度、呼吸、滾筒放鬆等無外部阻力曲線動作（confidence 表示「確定唔適用」）。
- overall low 者＝等長/自重承重，阻力角度全程大致恆定；只作預設，可日後覆核。
- 實作：按 wger_id 將 JSON 同 CSV 的 `resistance_profile` 同 `resistance_confidence` 更新；唔好改 `lengthened_tension`。

| wger_id | name | 建議 profile | confidence | 短理由 |
|---|---|---|---|---|
| 1572 | Bird Dog | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 178 | Deadbug | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 297 | Hollow Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Gym mat） |
| 1852 | L-sit | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 458 | Plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1091 | Plank Shoulder Taps | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Gym mat） |
| 580 | Side Plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1776 | Suitcase Carry | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 675 | Turkish Get-Up | overall | high | 土耳其起立，全程多階段負重 |
| 718 | Wall Squat | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1408 | Wall-sit | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1966 | 1/2 Kneeling Thoracic Rotation | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1115 | 3D lunge warmup | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 997 | 4-count burpees | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2564 | 90/90 Breathing | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2613 | 90/90 Hip Switches | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1828 | Abdominal Draw-In | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 56 | Abdominal Stabilization | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2690 | Active Hang | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 2614 | Adductor Rock Backs | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2670 | Alternate Walking | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1804 | ankle dorsiflexion rocks | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1864 | Ankle Roll | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2770 | Approach Jump | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1141 | Arabesque | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2533 | Arch Hang | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 1590 | Arm and neck stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1606 | Arm Raises (T/Y/I) | ascending | medium | 側舉/Y式徒手，手臂抬至頂部力臂最大（重力向下） |
| 31 | Axe Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 1263 | Back bridge | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1742 | Back Lever | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 1010 | Back neck stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 995 | Backward arm circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1005 | Backward shoulder rotation | unclassified | low | 肩旋轉活動度，無明確負荷 |
| 1092 | Bag training | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1525 | Ball Slams | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1524 | Battle Ropes | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1687 | Bear crawl pull through | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 57 | Bear Walk 2 | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1953 | Bent-knee Iron Cross | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1840 | Bent-Leg Hamstring Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1483 | Bizeps Curls Trifecta | overall | medium | 彎舉變化，全程平均 |
| 1475 | Black Widow Knee Slides | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1363 | Blackroll | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1630 | Blaze | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench,Dumbbell,Kettlebell） |
| 2482 | Bobbing Exhale Drill | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1373 | box jumps | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2542 | Boxing | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1577 | Bretzel stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1579 | Bronco | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 132 | Burpees | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 915 | Bus Drivers | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1710 | Butchers Block Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1843 | Butterfly Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2734 | Cable Back Pressure | overall | low | 滑輪後壓，阻力恆定 |
| 2735 | Cable Side Pressure | overall | low | 滑輪側壓，阻力恆定 |
| 1854 | Calves foam roller | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1911 | Cat Plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1938 | Cat-Cow | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1002 | Child's pose | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1006 | Chin tuck | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1282 | Chin-up Isometric Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 1223 | Claps over the head | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1449 | ClimbMill | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1015 | Clockwise neck circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1450 | Cobra Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2695 | Controlled Brisk Swim | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2487 | Cool-Down Swim | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1912 | Core Rotation | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2525 | Couch Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1016 | Counterclockwise neck circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2769 | Countermovement Jump (CMJ) | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1400 | Crossbody Hamstring Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1395 | Crossbody Leg Swings | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2685 | Cross-Body Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1666 | Curl  - With Shoulder Elevated | descending | medium | 肩抬高彎舉，二頭拉長位最難 |
| 2452 | Curl De Muñeca Con Barra | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Barbell,Bench） |
| 177 | Cycling | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1204 | Cycling cardio session | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1496 | DB Upper Chest Variation | descending | medium | 上斜啞鈴胸推，底部拉長位最難 |
| 182 | Deadhang | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1591 | Deep breathing (standing or seated) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1536 | Delt Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1556 | Devil’s Press | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 1940 | Diaphragmatic Breathing | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1713 | Doorway Pectoral Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1827 | Double-Leg Abdominal Press | ascending | medium | 雙腿腹壓，縮短位最難 |
| 1482 | Dumbbell Cheat Curl | overall | medium | 作弊彎舉借力，全程平均 |
| 1116 | Dumbbell farmer's carry | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 1503 | Dumbbell Frog Press | descending | low | 啞鈴蛙式推，底部拉長位最難 |
| 1602 | Dumbbell Scaption | ascending | high | 啞鈴肩胛面抬舉，頂部力臂最大，重力垂直向下 |
| 1429 | Dumbbell Shoulder Rotations | overall | low | 肩旋轉，重力垂直於旋轉軸 |
| 1824 | Dumbell Tate Press | descending | medium | 躺姿 Tate press，肘屈曲拉長位最難 |
| 1286 | Dynamic Planche | descending | medium | 動態平板支撐前傾，拉長（肩伸展）位最難 |
| 1099 | Dynamic side hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Kettlebell） |
| 1288 | Dynamic side plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2480 | Easy Continuous Swim (Freestyle) | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2531 | elbow lever | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1391 | Elephant Walks | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2615 | Elevated Hamstring Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1027 | Elevated prayer stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 962 | Elliptical | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2692 | Exhale and Body-position Swim Drill | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1835 | External Rotation Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1921 | Extreme Lat Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1919 | Extreme Pec Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1920 | Extreme Shoulder Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2744 | Fat Grip Dumbbell Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 2694 | Feet-assisted Straight-bar Support | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 820 | Fingerboard 20 mm edge | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1956 | Fire Hydrant Circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1950 | Foam Roll IT Band | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1860 | Foam Roller Adductors | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1856 | Foam Roller Anterior tibialis | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1859 | Foam Roller Gluteus | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1857 | Foam Roller Iliotibial band | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1858 | Foam Roller quadriceps | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 994 | Forward arm circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1004 | Forward shoulder rotation | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1238 | Frog stand | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1844 | Frog Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1245 | Front Lever | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1252 | Front lever pull-up | ascending | high | 前水平引體，拉近縮短位最難 |
| 1214 | Front lever tuck | ascending | medium | Tuck front lever，水平位最難，縮短位保持 |
| 1011 | Front neck stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1307 | Front Plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2527 | Front Split Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 260 | Full Sit Outs | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2655 | Gentle Reverse Kegels | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2775 | German Hang | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1592 | Guided or free meditation | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1398 | Hamstring Chokes | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1855 | Hamstring Foam roller | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1387 | Hamstring Kicks | ascending | medium | 腿後勾/踢，重力向下，頂部屈膝位最難 |
| 1516 | Handstand | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2656 | Happy Baby | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1018 | Head tilts | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1007 | Head turns | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 284 | Hercules Pillars | ascending | medium | Hercules Pillars 高位滑輪夾胸，縮短位最難 |
| 285 | High Knee Jumps | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1318 | High Knee Skips HD | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 983 | High knees | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1001 | High plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2447 | Hip Airplane | overall | low | 髖飛機，單腿平衡 |
| 1862 | Hip Circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1863 | Hip Crossover | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1867 | Hip Flexor Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1712 | Horizontal Shoulder Flexion Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1101 | Horizontal traction isometry | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 1846 | Horse Stance (Side Splits) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2743 | Hub Lift | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1487 | Hyper Y W Combo | ascending | medium | 俯臥 Y/W 抬舉，頂部縮短位最難 |
| 1248 | Ice cream maker | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 312 | Incline Plank With Alternate Floor Touch | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1693 | Incline Static Hold | descending | medium | 上斜啞鈴靜態保持，底部拉長位承重 |
| 1914 | Isometria alle parallele | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2728 | Isometric Dumbbell Pronation Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench,Dumbbell） |
| 314 | Isometric Wipers | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2729 | Isometric Wrist Curl Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench,Dumbbell） |
| 2726 | Isometric Wrist Rising Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Dumbbell） |
| 1445 | Jerk OL | overall | medium | 爆發式挺舉，全程加速 |
| 319 | Jogging | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 993 | Jump rope: basic jumps | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1314 | Jumping Jack HD | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 320 | Jumping Jacks | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2555 | Kegel Exercise | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2727 | Kettlebell Wrist Turnover | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench,Kettlebell） |
| 2481 | Kick with Board | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1452 | Knee to Chest Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1442 | Kreis Press DB | descending | medium | 啞鈴環形推，底部拉長位最難 |
| 382 | L Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1434 | Lat Pull DB | descending | medium | 啞鈴 pullover 式拉，過頭拉長位最難 |
| 2772 | Lateral Bound to Stick | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1325 | Lateral Push Off | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1514 | Lateral Walk | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1013 | Left levator scapulae stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1008 | Left neck stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1589 | Leg and hip stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1670 | Leg Swings (Front–Back) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1909 | Leg Wheel | descending | medium | 腿輪，伸展拉長位最難（如腹輪） |
| 1949 | Limber 11 | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2526 | Long Lunge Pulse Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1853 | L-Sit (Foot Supported) | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1741 | L-Sit Pull-ups | ascending | high | L-sit 引體，拉至頂端縮短位最難 |
| 1868 | Lunge with Twist Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1869 | Lying Figure Four Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1870 | Lying Hamstring Stretch with Band | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1584 | March or jog in place | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1965 | Marching High Knees | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1089 | Medicine ball twist | overall | medium | 藥球扭轉，離心力恆定 |
| 1939 | Neck CARs | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1717 | Neck extension | descending | low | 頸後伸，重力向下，伸展位拉長 |
| 1017 | Neck half circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 998 | No push-up burpees | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1822 | Open Book | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1808 | Parallel Bar Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2774 | Pidgeon | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1872 | Pigeon Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2691 | Pike Hold (Floor) | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2532 | Planche Lean Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1489 | Plank Jacks | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1766 | Plank Reach | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1410 | Plank with Alternating Leg Lift | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1406 | Plank-to-Elbow Extension | descending | medium | 平板撐至肘伸，肩/三頭拉長位最難 |
| 1275 | Plantarflexion Stretch with Band | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1430 | Plate Pinch Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2768 | Pogo jumps | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2488 | Posterior Pelvic Tilt | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1284 | Pseudo Planche Push-up | descending | medium | 偽平板撐伏地挺身，底部拉長位最難 |
| 1905 | Pullback | ascending | medium | 滑輪回拉，縮短位（肘後）最難 |
| 1537 | Pull-up Isometric Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Pull-up bar） |
| 821 | Pullup on fingerboard | ascending | medium | 指力板引體，拉至頂端縮短位最難 |
| 1462 | punches | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2617 | Quad Sets | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2687 | Quadriceps Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 957 | Quadriped Arm and Leg Raise | ascending | medium | 四足對側抬手腳，抬高位力臂最大 |
| 1028 | Quadruped thoracic rotation left | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1029 | Quadruped thoracic rotation right | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2671 | Radio Taiso | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1287 | Reach ups | ascending | medium | 仰臥舉臂/腿向上，頂部縮短位最難 |
| 1960 | Rear-foot-elevated Hip Flexor Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2486 | Recovery Bobbing | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1216 | Recruitment Pulls | ascending | medium | 引體起始拉動，縮短位最難 |
| 1376 | Recumbent Bike | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2549 | Retro Treadmill Walking | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 500 | Reverse Plank | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1215 | Reverse Snow Angel | ascending | medium | 反向雪天使，手臂抬離地面頂部最難 |
| 2745 | Rice Bucket Training | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1014 | Right levator scapulae stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1009 | Right neck stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1832 | Ring Support Hold | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1399 | Roll Down | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1954 | Roll-overs into V-sits | ascending | medium | 滾翻至 V 坐，頂端腹肌縮短位最難 |
| 2747 | Rope Climb | ascending | medium | 爬繩，拉向頂端為主 |
| 1374 | Rotary Torso Machine | overall | medium | 旋轉躯幹器械，凸輪式阻力平均 |
| 1093 | Rowing Machine | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 527 | Run | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 529 | Run - Interval Training | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 530 | Run - Treadmill | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1874 | Runners Lunge Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1435 | Scapula Pulls | ascending | high | 肩胛下沉拉，縮短位最吃力 |
| 1574 | Schwimmen | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1207 | Scorpion Kick | ascending | medium | 俯臥蠍子踢，背伸肌縮短位最難 |
| 1477 | Seated Corkscrew | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1680 | seated figure four | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench） |
| 1959 | Seated Piriformis Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1841 | Seated Shoulder Extension Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2523 | Serratus Wall Slide Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1884 | Shinbox IR Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1081 | Shoulder dislocates | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1714 | Shoulder Dumbbell Pendular Exercise | overall | low | 鐘擺式肩部運動，離心力 |
| 2693 | Shoulder Flexion Wall Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1338 | Shoulder Raise (Dumbbell) | ascending | high | 啞鈴側舉，重力向下，頂部力臂最大 |
| 1443 | Shoulder Raise Side and Front DB | ascending | high | 啞鈴側/前舉，重力向下，頂部力臂最大 |
| 1019 | Side plank right | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1861 | Side stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2484 | Side-Kick Breathing (Kickboard) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1582 | Side-laying interior rotation | overall | low | 側臥肩內旋，中段重力力臂最大 |
| 1022 | Single Arm Plank to Row | overall | medium | 撐板划船，動作全程核心抗旋，阻力平均 |
| 1393 | Single Leg Hamstring Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2667 | Single-Leg Balance with Eyes Closed | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2668 | Single-Leg Balance with Kettlebell Circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2616 | Single-leg BOSU balance | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1735 | Single-leg side glute press | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Incline bench） |
| 2619 | Single-Leg Soft-Landing Holds | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1394 | Sit & Reach | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1274 | Sitting Calf Stretch (Dorsiflexion) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1526 | Ski Machine | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 595 | Skipping - Standard | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1210 | Skydiver with arms in T-position | ascending | medium | 俯臥超人式，伸展頂端最難 |
| 1523 | Sled Push | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1711 | Sleeper Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 804 | Sloper hanging | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1952 | SMR Glutes (lax ball) | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1576 | Snap Down | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1839 | Solo Hip Flexor Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1810 | Sphinx | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2645 | Squat -> Stand Coordination | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 614 | Squat Jumps | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2528 | Squat Sky Reach Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1548 | Stair Master | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1232 | Standing biceps stretch left | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1233 | Standing biceps stretch right | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2771 | Standing Broad Jump | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1239 | Standing Calf Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1875 | Standing IT Band Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1396 | Standing Pancake | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 623 | Standing Rope Forearm | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1240 | Standing Soleus Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 624 | Stationary Bike | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1618 | Stationary bike cardio | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2666 | Step Calf Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1962 | Step Jack | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 2673 | Stomach Vacuum | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1847 | Straddle L-Sit | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2761 | Straight Leg Hamstring Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2485 | Stroke-and-Roll Drill | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1583 | Supine press | descending | medium | 仰臥推舉，底部拉長位最難 |
| 1876 | Supported Calf Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 927 | Suspended crossess | descending | medium | 懸吊十字飛鳥，底部張開拉長位最難 |
| 961 | Swimming 50m sprints | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1285 | Talons fesses | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 2776 | Thread the Needle Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1425 | Toe Taps | ascending | medium | 仰臥腳尖點地，腿下放前抬位最難（腹縮短） |
| 1390 | Toe Touch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1451 | Torso rotation stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2732 | Towel Grip Dead Hang | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1581 | Trap press | overall | medium | Trap press，壓力平均 |
| 1615 | Treadmill Cardio | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1230 | Triceps stretch left | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1231 | Triceps stretch right | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1259 | TRX Obliques | ascending | medium | TRX 腹斜肌，頂端扭轉最難 |
| 2765 | TRX/Rings Y Raise | ascending | medium | TRX Y 舉，傾斜越大越難，頂端縮短位最難 |
| 1704 | Tuck L-sit | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Bench） |
| 1916 | Tuck planche | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 1381 | Upper Back | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 688 | Upper External Oblique | ascending | medium | 腹外斜肌上提，縮短位最難 |
| 1104 | Walking | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1103 | walking bridge | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1679 | Wall Angels | ascending | medium | Wall angel 手臂上舉，頂端斜方/後三角最吃力 |
| 1100 | Wall balls | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |
| 1196 | Wall Drills | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 711 | Wall Handstand | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：BW） |
| 716 | Wall Slides | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2483 | Wall-Hold Rotation | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2676 | Weighted neck flexion | descending | low | 負重頸屈，重力向下拉長位 |
| 2543 | Wrist circles | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2680 | Wrist rocks | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 2686 | Wrist Stretch | unclassified | high | 伸展/活動度/呼吸/放鬆，無外部阻力曲線 |
| 1244 | Yoga exercise: Cow-cat | overall | low | 等長/承重保持或自重穩定，阻力角度全程大致恆定（器械：Gym mat） |
| 1083 | YWTs | ascending | medium | 俯臥 Y/W/T 抬舉，重力向下，頂部最難 |
| 908 | Zone 2 Running | overall | medium | 循環/連續式有氧或爆發跳躍，無單一峰值位，整體平均 |

## B) 現有 947 分類修正（共 18 項；delt_head 經掃描無明顯錯誤）

規則：低滑輪側舉阻力在底部最大＝descending；肩/胸推類 bench 一律 lengthened/descending；行（row）如標 lengthened 卻 ascending 係自相矛盾。

| wger_id | 欄位 | 現值 → 建議值 | 理由 |
|---|---|---|---|
| 1470 | resistance_profile | ascending → descending | 標 lengthened，且 sim #4 單臂高位下拉為 descending，自相矛盾 |
| 1117 | resistance_profile | ascending → overall | Seated Cable Row 標 lengthened 但 ascending；滑輪水平拉力全程接近恆定 |
| 394 | resistance_profile | ascending → overall | 同上（Long-pulley low row） |
| 1621 | resistance_profile | ascending → overall | 同上（Unilateral cable row） |
| 1486 | resistance_profile | ascending → overall | 同上（Alternating high cable row） |
| 2663 | resistance_profile | ascending → overall | 同上（Single-arm cable row） |
| 1807 | resistance_profile | overall → descending | 低滑輪背後側舉，底部力臂最大 |
| 1378 | resistance_profile | overall → descending | 低滑輪單臂側舉，標 lengthened，底部最難 |
| 2624 | resistance_profile | overall → descending | Lean-away 側舉，底部（拉長）最難 |
| 1730 | resistance_profile | overall → descending | 低滑輪側舉，同上 |
| 1753 | resistance_profile | overall → descending | 低滑輪側舉（Back），同上 |
| 1752 | resistance_profile | overall → descending | 低滑輪側舉（Front），同上 |
| 1882 | lengthened_tension | lengthened → mid | 高滑輪側舉頂部/中段最難，唔係拉長位 |
| 1094 | lengthened_tension + profile | mid/overall → lengthened/descending | Seated Bench Press，同 wger-73 Bench Press 一致 |
| 445 | lengthened_tension | mid → lengthened | Pause Bench 底部停頓，應同其他 bench 一致 |
| 197 | lengthened_tension | mid → lengthened | Dips between benches，底部肩/胸拉長最難（profile 已 descending） |
| 1320 | lengthened_tension | mid → lengthened | Bench Dips On Floor，同上 |
| 1270 | lengthened_tension + profile | mid/overall → shortened/ascending | 低→高滑輪夾胸，縮短位最難，同 wger-1690 Cable Fly Upper Chest 一致 |

備註（不需改，已核對 OK）：Bench Press 系（73/76/75/185/186/537/538）、Pec Deck(1904)、Hip Thrust(294)、DB Lateral Raise(348)、Leg Extension(369)、Face Pull 系、Cable Fly Lower/Upper(1691/1690)、Pullover 系、Upright Row 皆合理。資料小問題：wger-1654 Machine Lateral Raise 器材欄為 `Gym mat`，應改為機械/器械。

## C) 39 動畫修正（共 7 項）

注意：以 contact sheet 縮圖（每格約 190px）判讀，只可確認姿勢、阻力箭嘴方向同標籤；細部 rot 數值需對照 source 確認。
其餘 32 個動作、平面、高亮肌肉、阻力向量判定正確。

| # | 動作 | 問題 | 具體改法 |
|---|---|---|---|
| 3 | cable_fly 高滑輪夾胸 | 標 shortened/ascending；高滑輪夾胸最難係雙臂打開（拉長）位，0%→100% 力臂愈來愈細 | tension→lengthened、profile→descending；阻力向量由滑輪錨點指向手，0% 手臂外展後（約水平外展 ~80°）向量垂直於手臂，100% 手合攏前方向量接近平行手臂（力臂縮小） |
| 6 | straight_arm_pulldown | 0% 阻力箭嘴與手臂共線（力臂≈0），無法表現 0% 最難；標 shortened/ascending 與實際不符 | 滑輪錨點移到頭頂上方；0% 手臂前上舉（肩屈曲~150°），向量垂直手臂；50% 手臂斜向下 45° 力臂最大；100% 手到大腿旁；tension→lengthened/mid、profile→descending（或 overall） |
| 7 | bent_over_row | 標 lengthened/ascending 自相矛盾，同 data wger-1698 m/asc 不一致 | tension→mid（profile 保持 ascending）；向量保持垂直向下，動畫無需改 |
| 16 | cable_rear_delt_fly | 手臂全程水平、100% 只微微後移；tension 標 lengthened 同 data wger-822 (mid) 不一致 | 100% keyframe 手臂水平外展角加大（約 60–70°，plane=transverse）；tension→mid |
| 20 | incline_curl | 標 overall/overall；斜凳彎舉手臂後垂於身後，二頭拉長位最難 | tension→lengthened、profile→descending；重力向量保持向下不變 |
| 32 | nordic_curl | tension 標 overall，但 0%（身體水平、膝伸直）係拉長位最難 | tension→lengthened（profile 已 descending） |
| 36 | leg_press_calf_raise | tension 標 shortened 但 profile 係 descending，矛盾；小腿提踵最難為腳跟下沉拉長位 | tension→lengthened；其餘向量不變 |

