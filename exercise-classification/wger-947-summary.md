# OOKM Training Log — 947 個 wger 動作張力曲線分類總結（已覆核修正）

> 依據阻力曲線／峰值扭矩出現關節角度與目標肌肉長度重新覆核，全面歸一為三類（`lengthened` 拉長位／`mid` 中段／`shortened` 縮短位），並已同步寫入 `data/wger-exercises.json`。

## 最終三類分佈（總計 947 個動作）

| 分類 (`lengthened_tension`) | 中文標籤 | 數量 | 佔比 |
|---|---|---:|---:|
| lengthened | 拉長位 | 158 | 16.7% |
| mid | 中段 | 571 | 60.3% |
| shortened | 縮短位 | 218 | 23% |
| **總計** | | **947** | **100%** |

## 重點生物力學修正清單（47 項）

| wger_id | 動作名 | 舊分類 → 新分類 | 修正理由 |
|---|---|---|---|
| wger-802 | 槓鈴行走弓箭步 / Barbell Lunges Walking | 未分類 (unclassified) → 中段 (mid) | 槓鈴行走弓箭步屬標準下肢複合箭步蹲（原表因 Walking 字眼誤歸未分類），張力分佈於屈膝屈髖中至底部 |
| wger-135 | 蝴蝶機夾胸 / Butterfly | 縮短 (shortened) → 中段 (mid) | 蝴蝶機夾胸由凸輪維持相對均勻阻力，峰值扭矩落於水平內收中段而非純縮短位（與窄握蝴蝶機一致） |
| wger-1751 | 滑輪胯下後拉 (Pull Through) / Cable pull through | Overall (mid) → 縮短 (shortened) | 滑輪胯下後拉纜繩向後水平拉引，底部纜繩近乎平行大腿（力臂小），頂部伸髖鎖定時纜繩垂直骨盆，峰值扭矩落於臀肌縮短位 |
| wger-146 | 腿推機提踵 / Calf Press Using Leg Press Machine | Overall (mid) → 拉長 (lengthened) | 腿推機伸膝提踵於踝背屈底部充分拉長腓腸肌並承擔最大張力（原表受 Leg Press 字眼誤歸 Overall） |
| wger-1466 | 哈克深蹲機提踵 / Calf Raise using Hack Squat Machine | Overall (mid) → 拉長 (lengthened) | 哈克深蹲機伸膝提踵於底部背屈拉長位負荷最大（與其他站姿／哈克提踵一致） |
| wger-204 | 上斜椅啞鈴二頭彎舉 / Dumbbell Incline Curl | 拉長 (lengthened) → 中段 (mid) | 啞鈴上斜彎舉雖於肩伸預拉二頭長頭，但底部垂直懸掛力臂接近 0，峰值扭矩落於前臂水平（肘屈約 70-90° 中段），有別於牧師椅／Bayesian 彎舉嘅拉長位達峰 |
| wger-206 | 啞鈴行走弓箭步 / Dumbbell Lunges Walking | 未分類 (unclassified) → 中段 (mid) | 啞鈴行走弓箭步屬標準下肢複合箭步蹲（原表因 Walking 字眼誤歸未分類），與站姿弓箭步一致 |
| wger-926 | 機械夾胸飛鳥 / Machine chest fly | 縮短 (shortened) → 中段 (mid) | 機械夾胸飛鳥採凸輪傳動，阻力曲線集中於胸大肌水平內收中段 |
| wger-803 | 單手滑輪三頭伸展 / One Arm Triceps Extensions on Cable | 拉長 (lengthened) → 縮短 (shortened) | 單手體側滑輪三頭伸展／下壓（非過頭位），肩中立位下伸肘鎖定（縮短位）承擔主要張力 |
| wger-1904 | 蝴蝶機夾胸 (Pec Deck) / Pec Deck | 縮短 (shortened) → 中段 (mid) | Pec Deck 蝴蝶機夾胸凸輪阻力曲線以中段為主，有別於啞鈴飛鳥（拉長位）同單手過中線 Press Around（縮短位） |
| wger-1620 | 坐姿啞鈴提踵 / Seated Dumbbell Calf Raise | Overall (mid) → 拉長 (lengthened) | 坐姿啞鈴提踵屈膝 90° 針對比目魚肌，底部踝背屈深拉位張力最高（與坐姿提踵機一致） |
| wger-549 | 坐姿過頭三頭推舉 / Seated Triceps Press | Overall (mid) → 拉長 (lengthened) | 坐姿過頭三頭推舉（肩屈約 180°），三頭長頭完全拉長，啞鈴／槓鈴於頭後深屈肘底部力臂最大 |
| wger-627 | 直腿硬舉 / Stiff-legged Deadlifts | Overall (mid) → 拉長 (lengthened) | 直腿硬舉屈膝極少、底部軀幹接近水平，膕繩肌於最大拉長位承受最高髖伸扭矩（與 RDL 阻力曲線一致） |
| wger-659 | 滑輪三頭下壓 / Triceps Extensions on Cable | 拉長 (lengthened) → 縮短 (shortened) | 滑輪三頭下壓（手臂貼身、肩中立位），並非過頭伸展；張力峰值落於伸肘鎖定前至縮短位，與其他 Cable Pushdown 一致 |
| wger-660 | 滑輪直桿三頭下壓 / Triceps Extensions on Cable With Bar | 拉長 (lengthened) → 縮短 (shortened) | 滑輪直桿三頭下壓（肩中立位），原表受英文名 Extensions 誤導歸拉長；實際峰值張力落於伸肘縮短位 |
| wger-2742 | Band Finger Extensions | 未分類 (unclassified) → 縮短 (shortened) | 彈力帶伸指隨拉開遞增阻力，於手指完全張開（伸指肌縮短位）達峰 |
| wger-2494 | Band Terminal Knee extension | Overall (mid) → 縮短 (shortened) | 彈力帶終端伸膝（TKE）阻力隨彈力帶拉長遞增，於完全伸膝鎖定（股四頭／VMO 縮短位）達峰值 |
| wger-2665 | Banded Monster Walk | 未分類 (unclassified) → 縮短 (shortened) | 彈力帶怪獸走於髖外展最寬位置（臀中肌縮短位）彈力帶張力最大 |
| wger-1877 | Banded Scapular Retraction | 未分類 (unclassified) → 縮短 (shortened) | 彈力帶肩胛後縮隨拉長遞增阻力，於肩胛完全夾緊（縮短位）達峰 |
| wger-958 | Biceps with TRX | 未分類 (unclassified) → 中段 (mid) | TRX 二頭彎舉隨身體傾斜角度變化，整體負荷集中於屈肘中段 |
| wger-112 | Body-Ups | 未分類 (unclassified) → 中段 (mid) | Body-Ups 屬徒手前臂撐起伸肘動作，張力集中於伸肘中段 |
| wger-1457 | Cable Press Around | Overall (mid) → 縮短 (shortened) | Cable Press Around 單手推過身體中線，水平內收至胸大肌最縮短位時纜繩與手臂接近垂直，峰值張力在縮短位 |
| wger-1854 | Calves foam roller | 拉長 (lengthened) → 中段 (mid) | 滾筒放鬆屬筋膜按壓而非拉長位關節扭矩負荷，與其他 Foam Roller 項目統一歸中段 |
| wger-1241 | Exercise Band Dorsiflexion | 未分類 (unclassified) → 縮短 (shortened) | 彈力帶踝背屈於足背完全勾起（脛前肌縮短位）阻力達峰 |
| wger-1242 | Exercise Band Plantarflexion | 未分類 (unclassified) → 縮短 (shortened) | 彈力帶踝蹠屈於腳尖完全繃直（小腿縮短位）阻力達峰 |
| wger-1860 | Foam Roller Adductors | 拉長 (lengthened) → 中段 (mid) | 內收肌滾筒放鬆屬筋膜按壓，與其他 Foam Roller 項目統一歸中段 |
| wger-1856 | Foam Roller Anterior tibialis | 縮短 (shortened) → 中段 (mid) | 脛前肌滾筒放鬆屬筋膜按壓，與其他 Foam Roller 項目統一歸中段 |
| wger-2775 | German Hang | 未分類 (unclassified) → 拉長 (lengthened) | 吊環 German Hang 屬極限肩伸拉長位等長支撐 |
| wger-1411 | Heel Touches | 未分類 (unclassified) → 縮短 (shortened) | 仰臥碰腳跟屬脊柱側屈動作，於腹斜肌最大縮短位達峰值張力 |
| wger-1298 | High-Cable Cross Tricep Extention - NB | 未分類 (unclassified) → 縮短 (shortened) | 高位滑輪交叉三頭伸展於底部伸肘鎖定段（縮短位）張力最集中 |
| wger-1578 | Hip hinge | 未分類 (unclassified) → 拉長 (lengthened) | 髖鉸鏈動作於前屈底部最大程度拉長膕繩肌與臀大肌 |
| wger-1487 | Hyper Y W Combo | 未分類 (unclassified) → 縮短 (shortened) | 俯臥背伸展配 YW 舉於頂端完全伸背與肩胛後縮（縮短位）達峰 |
| wger-1441 | Incline OHP DB | 未分類 (unclassified) → 中段 (mid) | 上斜椅啞鈴過頭推舉屬複合肩推，阻力集中於中段 |
| wger-1702 | Jalón al pecho con agarre ancho | 未分類 (unclassified) → 中段 (mid) | 西班牙文 Jalón al pecho con agarre ancho 即寬握高位下拉，張力集中於中段至拉下段 |
| wger-1641 | Kettlebell One Legged Deadlift | Overall (mid) → 拉長 (lengthened) | 單腳壺鈴硬舉屬純髖鉸鏈動作，峰值力矩出現於底部軀幹水平、膕繩肌最大拉長位 |
| wger-1967 | lento avanti seduto | 未分類 (unclassified) → 中段 (mid) | 意大利文 lento avanti seduto 即坐姿肩推，張力集中於推舉中段 |
| wger-1703 | Patadas traseras | 未分類 (unclassified) → 縮短 (shortened) | 西班牙文 Patadas traseras 即俯身三頭後踢，肘完全伸直（三頭縮短位）時前臂水平、重力力臂最大 |
| wger-1521 | Pendular hack | 未分類 (unclassified) → 拉長 (lengthened) | 鐘擺哈克深蹲於深度屈膝底部負荷最大，股四頭於拉長位承受峰值扭矩 |
| wger-1755 | Shoulder Y-pull cable | 未分類 (unclassified) → 縮短 (shortened) | 滑輪肩部 Y 字上拉於頂端肩外展外旋（後束／下斜方縮短位）張力最大 |
| wger-1736 | Single-Leg Deadlift with Dumbbell | Overall (mid) → 拉長 (lengthened) | 單腳啞鈴硬舉於軀幹水平底部拉長膕繩肌與臀部，阻力峰值在最大拉長位（與 Single Leg RDL 一致） |
| wger-1210 | Skydiver with arms in T-position | 未分類 (unclassified) → 縮短 (shortened) | 俯臥 T 字起飛於頂端伸背與後束水平外展（縮短位）承受最高重力力矩 |
| wger-1778 | Supino inclinado | 未分類 (unclassified) → 中段 (mid) | 葡萄牙文 Supino inclinado 即上斜臥推，多關節推舉張力覆蓋底至中段 |
| wger-1246 | TRX roll out | 未分類 (unclassified) → 拉長 (lengthened) | TRX 健腹前推於身體前伸接近水平時腹直肌在拉長位承受最大抗伸展扭矩（與 Ab Wheel 一致） |
| wger-2763 | TRX/Rings Chest Fly | 未分類 (unclassified) → 拉長 (lengthened) | TRX／吊環胸飛鳥於底部雙臂張開（胸大肌深度拉長位）時身體水平分力最大，峰值張力在拉長位 |
| wger-2454 | YTW Raises | 未分類 (unclassified) → 縮短 (shortened) | 俯身 YTW 舉於雙臂抬至水平頂端（肩袖／中下斜方縮短位）重力力臂最大 |
| wger-1885 | YTWL Exercise | 未分類 (unclassified) → 縮短 (shortened) | YTWL 訓練於肩胛後縮上抬頂端（縮短位）承受峰值重力力矩 |
| wger-1083 | YWTs | 未分類 (unclassified) → 縮短 (shortened) | YWT 俯身肩胛上舉於頂端完全收縮（縮短位）達峰值力矩 |

## 其餘原「未分類」歸類說明

其餘 275 個原標記「未分類」嘅伸展、心肺、等長支撐與輔助動作已按關節角度與目標肌肉長度歸入三類（靜態伸展／懸垂 → lengthened；彈力帶末端收縮／擠壓類 → shortened；心肺／滾筒／平衡／一般複合 → mid），確保 947 個動作 100% 有對應、無遺漏。


---

---

---

## 第二分類：阻力曲線（`resistance_profile`）

以**成個動作行程嘅阻力／難度分佈**判斷（唔係淨睇單一峰值點），與第一分類 `lengthened_tension`（179 / 548 / 220，2026-12-15 審核同步更新）並存：

- **`descending`（下降型）**：拉長位／底部最難，之後越嚟越易（例：Bench Press、Squat、Leg Press、RDL、Preacher Curl、Overhead Triceps Extension、DB Fly）。
- **`ascending`（上升型）**：縮短位／頂部最難（例：Rows、Hip Thrust、Cable Pull-Through、Pushdown、Leg Extension、DB Lateral Raise、Kickback、彈力帶動作）。
- **`overall`（整體型）**：全程阻力相對平均（例：Pec Deck、Cable Fly、Machine Fly、Cable/Machine Lateral Raise、Incline Curl、Standing Curl）。
- **`unclassified`（未分類）**：非典型阻力曲線（靜態伸展、心肺、滾筒、平衡、等長支撐或名稱含糊動作），唔夾硬估。

### 阻力曲線四類分佈（總計 947 個動作）

| `resistance_profile` | 中文標籤 | 數量 | 佔比 |
|---|---|---:|---:|
| descending | 下降型 | 263 | 27.8% |
| overall | 整體型 | 214 | 22.6% |
| ascending | 上升型 | 317 | 33.5% |
| unclassified | 未分類 | 153 | 16.2% |
| **總計** | | **947** | **100%** |

### 2026-12-15 審核批量補全與修正（`docs/audit-corrections-2026-12-15.md`）
- **A 部分（原 332 個未分類補全）**：補全 179 個動作阻力曲線，餘 153 個伸展／活動度／呼吸／滾筒放鬆／平衡／名稱含糊動作保留 `unclassified`（含 23 項批量抽查改判）。
- **B 部分（18 項既有分類修正）**：修正單臂高位下拉（wger-1470 → descending）、5 項滑輪划船（→ overall）、6 項低滑輪側舉（→ descending）、高滑輪側舉（wger-1882 → mid）、Seated/Pause/Bench Dips（→ lengthened）、Low Pulley Cable Fly（wger-1270 → shortened/ascending）。


### Bench Press 系列跟進修正（17 個）
將所有平／上斜／下斜自由重量及史密夫臥推（不含坐姿機械推胸 wger-1094）由 mid 修正為 lengthened（保持 descending）：wger-73, wger-76, wger-75, wger-185, wger-186, wger-1228, wger-538, wger-537, wger-539, wger-1436, wger-498, wger-598, wger-2536, wger-1497, wger-1498, wger-1467, wger-1773。


---

## 肩部三角肌頭分類（`delt_head`）

涵蓋全部 155 個 shoulders 主肌動作＋4 個經典後束／面拉動作（wger-222、wger-1732、wger-2766、wger-1098，保留原有 primaryMuscles 唔變），共 **159** 個：

| `delt_head` | 中文標籤 | 數量 | 典型例子 |
|---|---|---:|---|
| front | 前三角 | 41 | Overhead Press (wger-687), Arnold Press (wger-20), Front Raises (wger-256) |
| mid | 中三角 | 19 | Lateral Raises (wger-348), Cable Lateral Raise (wger-1378), Upright Row (wger-694, 註：斜方同時參與) |
| rear | 後三角 | 26 | Facepull (wger-222), Pec Deck Rear Delt Fly (wger-1775), Cable Rear Delt Fly (wger-822), Bent-over Lateral Raises (wger-82) |
| unclassified | 未分類 | 73 | 聳肩、肩袖內外旋、伸展、游泳、全身複合或靜態支撐，唔夾硬估 |


---

## 胸肌分區分類（`chest_region`）

涵蓋全部 **112** 個 `chest` 主肌動作（保留原有 `primaryMuscles: ["chest"]` 聚合不變，低信心唔夾硬估）：

| `chest_region` | 中文標籤 | 數量 | 典型例子 |
|---|---|---:|---|
| upper | 上胸 | 17 | Incline Bench Press (wger-538/537/539), Incline DB Fly (wger-308), Low Pulley Cable Fly (wger-1270/1691), Decline Push-Ups (wger-1112) |
| mid | 中胸 | 47 | Bench Press (wger-73/75), Pec Deck (wger-1904), Butterfly (wger-135), Cable Fly Middle Chest (wger-1689), Push-Up (wger-1551) |
| lower | 下胸 | 10 | Decline Bench Press (wger-185/186), Dips (wger-194), High-to-Low Cable Fly (wger-1690), Incline Push-Ups (wger-1111) |
| unclassified | 未分類 | 38 | 拉舉、伸展、有氧／波比跳、等長支撐或非胸主導複合動作，唔夾硬估 |
