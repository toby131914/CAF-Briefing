CAF 雲端展示版｜僅限虛構測試資料。請勿使用真實人員資料、單位帳密或機敏資料。

1. 將壓縮檔內全部檔案上傳至 GitHub 私人儲存庫的 main 根目錄，取代同名檔案。確認 render.yaml 與 app.py 同層。原本電腦上的本機版可繼續使用。雲端版不會匯入原資料庫。
2. 登入 https://console.neon.tech/ 建立一個獨立 Free 專案，可選新加坡地區。在 Connect 選取直接連線（關閉 Connection pooling），複製完整 postgresql:// 連線字串，包含密碼和查詢參數。
3. 登入 https://dashboard.render.com/ 選 New → Blueprint，授權連接此 GitHub 儲存庫，選 main，確認 Free 方案。使用根目錄 render.yaml。DATABASE_URL 填入步驟 2 的連線字串，ADMIN_PASSWORD 填入全新隨機密碼（16 至 128 字元）。SECRET_KEY 會自動產生。不可將密碼或連線字串貼到 GitHub、聊天或截圖。
4. 確認部署，等狀態 Live，打開服務頁提供的 https:// 開頭、.onrender.com 結尾的網址。首次使用 admin 和新密碼登入，進入個人設定更換初始密碼。ADMIN_PASSWORD 僅於空資料庫初始化時使用，後續修改環境變數不會重置帳號。
5. 透過帳號管理新增一般用戶。用手機無痕視窗檢查登入前無資料、登入後可查詢、一般用戶無管理按鈕。只分享網站網址和個別用戶帳密，請分開傳遞。重啟服務後再測試資料是否保留。
6. 免費服務閒置後會休眠。若部署失敗，檢查 Logs 並遮蔽所有憑證。登入連續失敗 10 次會暫停全站登入最多 60 秒。此版本供小規模展示，沒有正式稽核、備援或正式環境資安驗證。Start.cmd 僅開啟 Render 控制台。
