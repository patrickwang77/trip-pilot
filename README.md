# TripPilot AI · AI 隨身旅遊幫手與領隊 PWA

參考《Gemini Notebook 福岡自由行隨身手冊》概念，結合 **Next.js App Router + Firebase（Auth / Firestore 離線即時同步 / App Hosting）+ Gemini 4 Interactions API（多模態消化 + Google Search Grounding）+ Open-Meteo 免費即時氣象** 打造的手機優先 PWA 隨身領隊應用程式。

## 核心特色

1. **雙模式行程輸入 / AI 消化**
   - 輸入目的地與日期從零 AI 規劃，或貼上現有筆記、機票訂房文字、上傳 **PDF／截圖** 交由 Gemini 多模態整理成結構化手冊。
2. **智慧階段簡報首頁**
   - 依日期自動切換「行前倒數 / 旅途中 Day N / 回程日 / 回顧」，結合即時天氣穿搭建議、下一站卡片與總進度。
3. **每日行程一鍵消去 + 離線可用**
   - 點一下打勾消掉（含刪除線與完成旅伴標記）、一鍵開啟 Google Maps 導航、Firestore IndexedDB 離線快取確保地鐵或機場沒訊號照常使用。
4. **行前與回程清單（團體 / 個人隱私隔離）**
   - 明確隔離「團體共用清單」與「個人私密清單（護照、藥品、網卡、信用卡）」，並內建回程退稅、液體／行動電源規範與海關檢疫提醒。
5. **當地美食名單 & 伴手禮推薦**
   - 可標記已吃／已買、未打卡篩選、伴手禮送禮對象備註、AI 聯網補推薦防踩雷歇業。
6. **航班資訊卡 & AI 即時查動態**
   - 登機證風格去回程航班卡，支援 Gemini Google Search 查證航廈與航班狀態，並提供 Google／FlightAware 直達連結。
7. **隨身 AI 領隊 + 一鍵修改行程提案**
   - AI 領隊已讀取完整行程與當日天氣，提出雨備或新餐廳建議時會附上「一鍵套用修改卡片」直接寫入手冊。
8. **管理員 + 嚴格白名單門禁（防 API 濫用）**
   - `/admin` 僅系統管理員可見，可直接在網頁管理允許登入使用的 Gmail 白名單。
   - 白名單成員可發起旅程及憑邀請碼加入指定該團；**未在白名單內的帳號即使拿到邀請碼也會被阻擋**，確保你的 Gemini API 額度不被陌生人消耗。

---

## 本機 30 秒快速啟動（Demo 模式＋內建福岡範例）

```bash
git clone https://github.com/patrickwang77/trip-pilot.git
cd trip-pilot
npm install
cp .env.example .env.local
npm run dev
```

開啟 `http://localhost:3000` 即可在 **本機 Demo 模式** 立即體驗預載的「福岡 4 天 3 夜自由行範例」、即時福岡 Open-Meteo 天氣與所有打勾消去互動。

### 啟用 AI 行程消化與隨身領隊

打開 `.env.local`（已被 `.gitignore` 排除，不會被推送到 Git）填入你的 Google AI Studio 金鑰：

```env
GEMINI_API_KEY=你的_Gemini_API_Key
ADMIN_EMAILS=your-admin@gmail.com
```

---

## 自行部署到你的 Firebase 專案（成為管理員）

### 1. 準備設定檔範本
```bash
cp .firebaserc.example .firebaserc
```
將 `.firebaserc` 與 `firebase.json` 中的 `your-firebase-project-id` 與 `supportEmail` 換成你自己的 Firebase 專案資訊（`apphosting.yaml` 已通用化，App Hosting 會自動注入 Web SDK 設定）。

### 2. 初始化 Firebase 專案
1. 建立 Firebase 專案並開啟 **Blaze（按用量計費）方案**（App Hosting 需要 Blaze，個人與親友使用量極低）。
2. 登入 Firebase CLI 並初始化服務：
   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest apps:create WEB "TripPilot AI"
   npx -y firebase-tools@latest apps:sdkconfig WEB
   npx -y firebase-tools@latest firestore:databases:create "(default)" --location="asia-east1"
   ```
   若要在本機開發連接雲端 Firebase，可將 `apps:sdkconfig` 取得的 Web SDK 設定填入 `.env.local`（雲端 App Hosting 部署時會自動帶入，無需寫入 `apphosting.yaml`）。
3. 更新 `firebase.json` 中的 `auth.providers.googleSignIn`（`supportEmail` 與 `authorizedRedirectUris`），部署規則與登入設定：
   ```bash
   npx -y firebase-tools@latest deploy --only firestore,auth
   ```

### 3. 設定 Secret Manager 並部署 App Hosting
```bash
# 存入 Gemini API Key 與管理員 Gmail（多個用逗號分隔）
npx -y firebase-tools@latest apphosting:secrets:set gemini-api-key
npx -y firebase-tools@latest apphosting:secrets:set admin-emails

# 建立 App Hosting 後端並授權存取 Secrets
npx -y firebase-tools@latest apphosting:backends:create --backend trippilot-ai --primary-region asia-east1 --root-dir /
npx -y firebase-tools@latest apphosting:secrets:grantaccess gemini-api-key --backend trippilot-ai
npx -y firebase-tools@latest apphosting:secrets:grantaccess admin-emails --backend trippilot-ai

# 部署上線
npx -y firebase-tools@latest deploy --only apphosting
```

### 4. 設定 Firebase Auth 授權網域（重要）
部署完成後取得 `*.hosted.app` 網址，前往 Firebase Console → **Authentication → Settings → Authorized domains**，將你的 `*.hosted.app` 網域加入授權清單。之後用你在 `admin-emails` 設定的 Gmail 登入，即可在首頁右上角看到 **「權限管理」**，自由新增旅伴白名單！

---

## 測試與檢查指令

```bash
npm run test          # 執行 Vitest 單元測試
npx tsc --noEmit      # TypeScript 型別檢查
npm run build         # Next.js 生產建置驗證
```
