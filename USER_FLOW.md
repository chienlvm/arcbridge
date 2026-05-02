# USER FLOW — ArcBridge
**Version:** 1.0  
**Date:** 2026-04-30  
**Tham chiếu:** MASTER_SPEC, SPEC_BACKEND, SPEC_FRONTEND, SPEC_SMARTCONTRACT

---

## 1. TỔNG QUAN USER JOURNEY

Hệ thống ArcBridge tập trung vào 3 luồng trải nghiệm chính:
1. **Khám phá:** Xem số liệu thống kê trực tiếp trên Landing Page.
2. **Bridge Token:** Luân chuyển USDC giữa Arc Network và 20+ chain khác.
3. **Messaging:** Gửi tin nhắn đa phương tiện xuyên chuỗi lưu trữ trên IPFS.

---

## 2. FLOW 1: TOKEN BRIDGE (USDC CCTP)

Đây là luồng sử dụng Arc App Kit để di chuyển USDC qua Circle CCTP.

### 2.1 Biểu đồ luồng (Sequence Diagram)

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (React)
    participant SDK as Arc App Kit
    participant Circle as Circle CCTP Infra
    participant BE as Backend API
    participant Arc as Arc Network

    User->>FE: Connect Wallet (RainbowKit)
    FE->>BE: POST /auth/nonce + verify (SIWE)
    BE-->>FE: JWT Token
    User->>FE: Chọn Source/Dest Chain & Amount
    FE->>SDK: kit.bridge({ from, to, amount, speed })
    SDK->>User: Yêu cầu Approve USDC (Source Chain)
    User->>FE: Confirm Wallet
    SDK->>User: Yêu cầu Burn USDC (Source Chain)
    User->>FE: Confirm Wallet
    FE->>BE: POST /api/bridge/tx (Lưu status: BURNING)
    Circle->>Circle: Attesting (~20s FAST / ~13m SLOW)
    FE->>BE: PATCH /api/bridge/tx (Update status: ATTESTING)
    Circle->>Arc: Mint USDC on Destination
    Arc-->>FE: Transaction Success Event
    FE->>BE: PATCH /api/bridge/tx (Update status: COMPLETED)
    FE->>User: Hiển thị Success + Link ArcScan
```

### 2.2 Các bước chi tiết
1. **Connect & Auth:** Người dùng kết nối ví và ký SIWE message để backend xác thực.
2. **Cấu hình:** Chọn chain nguồn (ví dụ: Ethereum), chain đích (Arc Network), nhập số lượng.
3. **Phí:** Xem breakdown phí (Gas, CCTP Fee, App Fee).
4. **Thực thi:**
   - Bước 1: Approve USDC trên chain nguồn.
   - Bước 2: Ký lệnh Burn USDC.
5. **Theo dõi:** App hiển thị trạng thái real-time từ `PENDING` -> `BURNING` -> `ATTESTING` -> `MINTING` -> `COMPLETED`.
6. **Hoàn tất:** Nhận USDC trên Arc Network (Finality < 1s).

---

## 3. FLOW 2: MESSENGER (IPFS + ARC)

Luồng gửi tin nhắn Rich Text kèm file đính kèm.

### 3.1 Biểu đồ luồng (Sequence Diagram)

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (React)
    participant IPFS as IPFS (Pinata Proxy)
    participant BE as Backend API
    participant Arc as MessengerContract (Arc)

    User->>FE: Compose Message (Rich Text + Files)
    FE->>BE: POST /api/upload (File/Content)
    BE->>IPFS: Pin content
    IPFS-->>BE: CID (Hash)
    BE-->>FE: Trả về Content CID
    Note over User, FE: Nếu ví không ở Arc, yêu cầu Bridge nhỏ USDC/Switch Network
    User->>FE: Click Send
    FE->>Arc: MessengerContract.sendMessage(recipient, CID, ...)
    User->>FE: Confirm Wallet (Gas fee USDC)
    Arc-->>FE: MessageSent Event
    FE->>BE: POST /api/messages/send (Lưu record + txHash)
    BE->>BE: Indexer detect on-chain event
    BE->>User: Push Notification (WebSocket)
```

### 3.2 Các bước chi tiết
1. **Soạn thảo:** Người dùng nhập Subject, nội dung (Rich Text) và đính kèm file.
2. **Upload:** Frontend gửi dữ liệu qua Backend proxy để lưu lên IPFS, nhận về CID.
3. **Chuẩn bị phí:** Nếu người dùng đang ở chain khác (ví dụ: Base), hệ thống gợi ý dùng App Kit bridge ~0.05 USDC sang Arc để làm gas.
4. **Gửi on-chain:** Người dùng ký giao dịch gọi hàm `sendMessage` trên Arc Network.
5. **Lưu trữ:** Metadata (người gửi, người nhận, CID, timestamp) được lưu vĩnh viễn trên Arc.
6. **Thông báo:** Backend indexer nhận event và gửi thông báo real-time cho người nhận thông qua WebSocket.

---

## 4. FLOW 3: XỬ LÝ LỖI (ERROR RECOVERY)

Đặc thù cho luồng Bridge khi quá trình Mint thất bại.

### 4.1 Quy trình phục hồi
1. **Phát hiện:** SDK/Frontend nhận thấy giao dịch Burn thành công nhưng không thể tự động Mint (do network timeout).
2. **Lưu trữ:** Trạng thái transaction được lưu vào `localStorage` và Backend (Status: `FAILED` hoặc `PENDING_MINT`).
3. **Thông báo:** User nhận được cảnh báo "Incomplete Transfer" kèm nút **[Manual Mint]**.
4. **Thực thi:** User click nút, SDK gọi hàm claim/mint với attestation đã có sẵn từ Circle.
5. **Kết quả:** Giao dịch hoàn tất, Backend cập nhật status sang `COMPLETED`.

---

## 5. CÁC ĐIỂM CHẠM VỚI BACKEND (API INTERACTION)

| Tính năng | API Endpoint | Trạng thái đồng bộ |
|---|---|---|
| **Auth** | `/auth/verify` | Cấp JWT để thực hiện các thao tác tiếp theo |
| **Stats** | `/stats` | Landing page lấy số liệu tổng TVB, TXs |
| **History** | `/bridge/history` | Xem lại các lệnh bridge cũ |
| **Inbox** | `/messages/inbox` | Xem danh sách tin nhắn đã nhận |
| **Real-time** | `/ws` | Nhận thông báo nhảy số stats và tin nhắn mới |

---

## 6. FLOW 4: CROSS-CHAIN SWAP (NON-USDC)

Dành cho các token như EURC, USYC hoặc Native token. Quy trình là sự kết hợp của 3 bước giao dịch.

### 6.1 Biểu đồ luồng (Sequence Diagram)

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (React)
    participant SDK as Arc App Kit
    participant BE as Backend API
    participant Arc as Arc Network

    User->>FE: Chọn Source Token (EURC) & Dest Token (USDC on Arc)
    FE->>BE: POST /api/bridge/tx (Status: SWAPPING_SOURCE)
    
    Note over FE, SDK: Bước 1: Swap sang USDC tại nguồn
    FE->>SDK: kit.swap({ from: EURC, to: USDC, chain: Source })
    User->>FE: Sign Approve + Swap
    SDK-->>FE: Swap Success (USDC received on Source)

    Note over FE, SDK: Bước 2: Bridge USDC sang Arc
    FE->>BE: PATCH /api/bridge/tx (Status: BRIDGING)
    FE->>SDK: kit.bridge({ from: Source, to: Arc, amount: USDC })
    User->>FE: Sign Approve + Burn
    SDK-->>FE: Bridge Success (USDC received on Arc)

    Note over FE, SDK: Bước 3: Swap sang Dest Token (nếu cần)
    FE->>BE: PATCH /api/bridge/tx (Status: SWAPPING_DEST)
    FE->>SDK: kit.swap({ from: USDC, to: EURC, chain: Arc })
    User->>FE: Sign Approve + Swap
    SDK-->>FE: Final Success (EURC received on Arc)

    FE->>BE: PATCH /api/bridge/tx (Status: COMPLETED)
    FE->>User: Hiển thị Success + Breakdown 3 steps
```

### 6.2 Các lưu ý về trải nghiệm
- **Atomic-like UX:** Frontend hiển thị một "Progress Stepper" duy nhất với 3 tick xanh.
- **Slippage:** Mỗi bước swap đều có slippage. SDK sẽ tính toán `minAmountOut` để đảm bảo user không bị hụt quá nhiều.
- **Gas:** User cần có gas token (ví dụ: ETH trên Ethereum, USDC trên Arc) cho cả 3 bước.
- **Resume:** Nếu user đóng tab ở Bước 2, khi mở lại, Backend sẽ nhắc "You have an ongoing bridge. Resume?"
*Tài liệu User Flow v1.0 — Đảm bảo tính nhất quán giữa hạ tầng Arc Network và trải nghiệm người dùng.*
