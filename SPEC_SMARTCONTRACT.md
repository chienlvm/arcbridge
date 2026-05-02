# SPEC_SMARTCONTRACT - MessengerContract
**Version:** 2.0
**Date:** 2026-04-30
**Stack:** Solidity ^0.8.20, Foundry, OpenZeppelin
**Tham chiếu:** MASTER_SPEC_v3_ARC_Network.md, USER_FLOW.md, SPEC_BACKEND.md, SPEC_FRONTEND.md

---

## 1. Mục tiêu và phạm vi

### 1.1 Mục tiêu
`MessengerContract` là contract ghi nhận metadata của tin nhắn cross-chain trên Arc Network:
- Ghi metadata on-chain: sender, recipient, chain metadata, CID, timestamp.
- Không lưu nội dung plaintext on-chain.
- Cho phép đánh dấu đã đọc.
- Hỗ trợ indexer/backend đồng bộ lịch sử theo event.

### 1.2 Ngoài phạm vi (off-chain)
Các phần sau bắt buộc xử lý ở Frontend/Backend:
- Upload file/content lên IPFS (Pinata proxy).
- Mã hóa nội dung trước khi pin IPFS (nếu bật chế độ private message).
- Notification realtime, pagination nâng cao, search/filter.

---

## 2. Arc Network constraints (bắt buộc tuân thủ)

| Chủ đề | Ràng buộc | Quy tắc triển khai |
|---|---|---|
| Gas token | Native USDC (18 decimals) | `msg.value` luôn hiểu là 18 decimals native token |
| ERC-20 USDC | 6 decimals | Chỉ dùng cho accounting ở backend/frontend, không dùng cho `msg.value` |
| `block.prevrandao` | luôn bằng 0 | Không dùng làm entropy/random |
| Timestamp | có thể trùng giữa các block | Không dùng timestamp để đảm bảo unique |
| Finality | nhanh, gần tức thì | Ưu tiên dựa vào event indexing thay vì polling nặng |
| `selfdestruct` | có hạn chế khi deploy | Không sử dụng `selfdestruct` |

### 2.1 Xác minh bằng Arc MCP (đã đối chiếu)
Các điểm sau đã được đối chiếu trực tiếp từ Arc Docs qua MCP:
- USDC native gas dùng 18 decimals, ERC-20 interface dùng 6 decimals.
- `block.prevrandao` luôn bằng 0, không dùng làm randomness.
- Block timestamp có thể trùng nhau ở các block liên tiếp.
- Finality deterministic dưới 1 giây.
- `SELFDESTRUCT` có ràng buộc trong quá trình deploy.

---

## 3. SMART CONTRACT - Cần Rõ Hơn (5 vấn đề trọng tâm)

| Vấn đề | Kết luận triển khai | Ảnh hưởng |
|---|---|---|
| Message encryption | Contract chỉ lưu CID. Encryption phải làm ở client trước khi upload IPFS (E2EE) | Giải quyết privacy concern |
| Access control | V1 dùng `Ownable` là đủ cho scope hiện tại; nếu cần scale moderation/admin operations thì mở rộng `AccessControl` theo role | Tránh over-engineering, vẫn có lộ trình scale |
| Gas optimization | Áp dụng strategy rõ ràng: custom errors, limit cap pagination, giảm string writes ở version sau, event/indexing chuẩn | Giảm phí và tăng hiệu năng đọc/ghi |
| Upgrade path | Mặc định immutable v1; nếu cần upgrade thì triển khai `V2 + migrate` hoặc UUPS có governance + timelock + audit | Không bị "trapped in v1" |
| Test coverage | Định nghĩa test matrix cụ thể (unit + fuzz + Arc-specific), không chỉ nêu con số >90% | Giảm rủi ro lỗi sau deploy |

### 3.1 Message encryption (làm rõ privacy boundary)
`MessengerContract` không và không nên xử lý mã hóa/giải mã nội dung vì:
- On-chain không phù hợp cho encryption workflow và key management.
- CID là pointer public; payload phải được mã hóa trước khi pin lên IPFS.

Quy trình chuẩn:
1. Frontend sinh symmetric key theo message.
2. Nội dung + file được mã hóa ở client.
3. Upload encrypted payload lên IPFS, nhận CID.
4. Chỉ CID + metadata được ghi on-chain qua `sendMessage`.
5. Key distribution xử lý off-chain (ví dụ ECIES theo public key recipient).

Tối thiểu phải đảm bảo:
- Không có plaintext xuất hiện trong calldata/event.
- `subject` nên là subject đã mã hóa hoặc subject hash nếu cần riêng tư hơn.

### 3.2 Access control (Ownable vs RBAC)
V1 scope hiện tại (fee/pause/withdraw) chỉ cần `Ownable`.

Khi scale, chuyển sang `AccessControl` với role rõ ràng:
- `DEFAULT_ADMIN_ROLE`: quản lý role.
- `PAUSER_ROLE`: pause/unpause.
- `FEE_MANAGER_ROLE`: set fee.
- `TREASURER_ROLE`: withdraw fees.

Nguyên tắc:
- Không thêm role moderator để "xóa/sửa message" vì phá tính bất biến on-chain.
- Moderation nên là tầng indexer/UI (ẩn hiển thị), không mutate dữ liệu chain.

### 3.3 Gas optimization strategy (cụ thể)
P0:
- Chuyển `require("...")` sang custom errors.
- Cap `limit` cho pagination (`limit <= 100`).
- Tránh đọc/ghi dư thừa trong cùng transaction.

P1:
- Cân nhắc thay `senderChain`/`recipientChain` string bằng `uint32 chainId`.
- Cân nhắc lưu `bytes32 cidHash` thay full CID (giữ CID full ở backend DB nếu cần).

P2:
- Benchmark gas bằng `forge snapshot` và gate PR theo gas budget.

### 3.4 Upgrade path (rõ quyết định)
Khuyến nghị chính thức:
- Giai đoạn hiện tại: immutable v1 để giảm attack surface.
- Nếu thay đổi lớn: deploy `MessengerContractV2`, backend indexer đọc song song v1+v2, frontend chuyển ABI/address theo feature flag.

Chỉ dùng UUPS khi thỏa cả 3 điều kiện:
1. Có governance/multisig + timelock.
2. Có test + audit riêng cho upgrade authorization.
3. Có quy trình rollback và incident runbook.

### 3.5 Test coverage (Arc-specific, không mơ hồ)
Coverage target:
- Unit + integration critical paths: >= 90%.
- Tất cả function public/external phải có test pass + revert path.

Test cases bắt buộc bổ sung:
- Fee edge: `msg.value == fee`, `< fee`, `> fee` (refund).
- Pagination edge: `offset >= total`, `limit = 0`, `limit > cap`.
- Authorization: non-recipient mark read phải revert.
- Pause state: state-changing functions bị chặn.
- Arc-specific:
    - Không phụ thuộc `block.prevrandao`.
    - Nhiều tx cùng timestamp vẫn không collision ID.
    - Decimal safety: không trộn raw amount giữa 18 và 6 decimals trong fee/accounting.

---

## 4. Kiến trúc dữ liệu contract

## 4.1 Struct v1 (đang dùng)

```solidity
struct Message {
    bytes32 id;
    address sender;
    string senderChain;
    address recipient;
    string recipientChain;
    string contentCID;
    string subject;
    uint256 timestamp;
    bool isRead;
}
```

### 4.2 Storage

```solidity
mapping(bytes32 => Message) public messages;
mapping(address => bytes32[]) public inbox;
mapping(address => bytes32[]) public outbox;
mapping(address => uint256) private userNonces;
uint256 public messageFee;
```

### 4.3 Lưu ý tối ưu gas
V1 chấp nhận lưu string trực tiếp để đơn giản tích hợp. Nếu tối ưu ở v2:
- Thay `senderChain`/`recipientChain` thành `uint32 chainId`.
- Lưu `bytes32 cidHash` thay vì full CID string.
- Subject có thể chuyển thành `bytes32 subjectHash`.

---

## 5. API contract chuẩn

### 5.1 Gửi tin nhắn

```solidity
function sendMessage(
    address recipient,
    string calldata recipientChain,
    string calldata senderChain,
    string calldata contentCID,
    string calldata subject
) external payable whenNotPaused nonReentrant returns (bytes32 messageId)
```

Validation bắt buộc:
- `recipient != address(0)`
- `bytes(contentCID).length > 0`
- `msg.value >= messageFee`

### 5.2 Đánh dấu đã đọc

```solidity
function markAsRead(bytes32 messageId) external whenNotPaused
```

Validation bắt buộc:
- Message tồn tại.
- Chỉ recipient được mark read.
- Nếu đã read rồi thì idempotent (không revert).

### 5.3 Query/pagination

```solidity
function getInbox(address user, uint256 offset, uint256 limit)
    external
    view
    returns (Message[] memory);

function getOutbox(address user, uint256 offset, uint256 limit)
    external
    view
    returns (Message[] memory);
```

Khuyến nghị limit:
- Hard cap `limit <= 100` để tránh out-of-gas khi query on-chain từ tooling.

### 5.4 Admin

```solidity
function setFee(uint256 newFee) external onlyOwner;
function withdrawFees() external onlyOwner;
function pause() external onlyOwner;
function unpause() external onlyOwner;
```

---

## 6. Message ID strategy (làm rõ)

## 6.1 V1 hiện tại
V1 đang tạo ID theo:

```solidity
bytes32 messageId = keccak256(
    abi.encodePacked(msg.sender, recipient, block.number, currentNonce)
);
```

Cách này chạy được, nhưng có thể chuẩn hóa tốt hơn để giảm phụ thuộc vào block fields.

### 6.2 Khuyến nghị hardening (trước mainnet)
Dùng entropy deterministic rõ nguồn:

```solidity
bytes32 messageId = keccak256(
    abi.encode(
        block.chainid,
        address(this),
        msg.sender,
        recipient,
        currentNonce,
        keccak256(bytes(contentCID))
    )
);
```

Lợi ích:
- Không phụ thuộc timestamp/prevrandao.
- Chống collision tốt hơn giữa nhiều môi trường/fork.
- Dễ trace khi debug/indexing.

---

## 7. Event contract với backend/indexer

## 7.1 Events chuẩn v1

```solidity
event MessageSent(
    bytes32 indexed id,
    address indexed sender,
    address indexed recipient,
    string senderChain,
    string recipientChain,
    string contentCID,
    uint256 timestamp
);

event MessageRead(bytes32 indexed id, address indexed reader);

event MessageFeeUpdated(uint256 oldFee, uint256 newFee);
event FeesWithdrawn(address indexed owner, uint256 amount);
```

### 7.2 Quy ước indexer bắt buộc
Backend/indexer phải lưu các trường sau cho mọi event:
- `chainId`
- `contractAddress`
- `blockNumber`
- `blockHash`
- `txHash`
- `logIndex`
- `eventName`
- `eventPayload`

Idempotency key cho DB:
- `chainId:txHash:logIndex`

Điều này đảm bảo reorg-safe và replay-safe.

---

## 8. Error model (senior-mode)

## 8.1 Hiện trạng v1
V1 đang dùng revert string (`require(..., "msg")`) - dễ đọc nhưng tốn gas.

### 8.2 Khuyến nghị chuyển custom errors

```solidity
error InsufficientFee(uint256 requiredFee, uint256 sentFee);
error InvalidRecipient();
error EmptyContentCID();
error MessageNotFound(bytes32 messageId);
error UnauthorizedReader(address caller, address recipient);
error NoFeesToWithdraw();
```

Mapping sang backend error catalog:
- `InsufficientFee` -> `SC_4001`
- `InvalidRecipient` -> `SC_4002`
- `EmptyContentCID` -> `SC_4003`
- `UnauthorizedReader` -> `SC_4004`
- `MessageNotFound` -> `SC_4005`

---

## 9. Security model & invariants

## 9.1 Invariants
1. Mọi `messageId` hợp lệ phải map đến đúng `messages[messageId].id == messageId`.
2. Mỗi message chỉ có đúng 1 recipient và 1 sender immutable sau khi tạo.
3. `isRead` chỉ có thể đổi từ `false -> true`, không rollback.
4. `withdrawFees` chỉ owner gọi được.
5. Khi paused, `sendMessage` và `markAsRead` phải bị chặn.

### 9.2 Threat model
- Reentrancy khi refund fee: đã có `nonReentrant`.
- Spam message: xử lý bằng `messageFee` hoặc rate limit backend.
- Front-running: không ảnh hưởng dữ liệu nội dung vì CID đã commit.
- Privacy leak: CID public, phải mã hóa payload ở frontend nếu cần private.

### 9.3 Guardrails bắt buộc
- `recipient != address(0)`
- Không cho CID rỗng.
- Validate `limit` cho pagination.
- Owner key cần multisig trước mainnet.

---

## 10. Testing strategy (Foundry)

## 10.1 Unit test tối thiểu
- `test_SendMessage_Success`
- `test_SendMessage_RevertOnZeroRecipient`
- `test_SendMessage_RevertOnEmptyCID`
- `test_SendMessage_RevertOnInsufficientFee`
- `test_SendMessage_RefundsExcessFee`
- `test_MarkAsRead_Success`
- `test_MarkAsRead_RevertIfNotRecipient`
- `test_MarkAsRead_Idempotent`
- `test_GetInbox_Pagination`
- `test_GetOutbox_Pagination`
- `test_Pause_BlocksStateChangingFunctions`
- `test_WithdrawFees_OnlyOwner`
- `test_WithdrawFees_RevertIfZeroBalance`

### 10.2 Property/Fuzz tests khuyến nghị
- Fuzz sender/recipient/nonce để kiểm tra uniqueness của messageId.
- Fuzz offset/limit cho pagination boundary.
- Fuzz fee values để đảm bảo accounting chính xác.

### 10.3 Arc-specific tests
- Không dùng `prevrandao` trong logic business.
- Test nhiều tx có cùng timestamp vẫn không collision ID.

---

## 11. Deployment spec (Arc Testnet -> Mainnet)

## 11.1 Foundry config baseline

```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc_version = "0.8.20"
optimizer = true
optimizer_runs = 200

[rpc_endpoints]
arc_testnet = "https://rpc.testnet.arc.network"
```

### 11.2 Deploy checklist
1. Verify owner address đúng (ưu tiên multisig).
2. `forge test -vvv` pass 100% critical tests.
3. `forge snapshot` chụp gas baseline.
4. Deploy bằng script có log đầy đủ constructor args.
5. Verify contract source trên explorer.
6. Publish ABI/address cho backend/frontend.
7. Chạy smoke test thật trên Arc (send/mark read/query).

### 11.3 Runtime monitoring checklist
- Theo dõi số lượng `MessageSent` theo giờ.
- Cảnh báo nếu `withdrawFees` bất thường.
- Cảnh báo nếu event gap giữa chain và indexer > N blocks.

---

## 12. Quyết định kiến trúc: Upgradeable hay Immutable

## 12.1 Đề xuất cho ArcBridge giai đoạn hiện tại
- Chọn **immutable v1** (không proxy) để giảm complexity và rủi ro upgrade.
- Nếu cần thay đổi lớn, deploy `MessengerContractV2` + migration off-chain index.

### 12.2 Khi nào mới nên dùng UUPS/Proxy
Chỉ cân nhắc khi:
- Tần suất thay đổi logic cao.
- Đã có quy trình governance + timelock + audit riêng cho upgrade path.

---

## 13. Interface contract cho FE/BE

## 13.1 ABI tối thiểu cho backend indexer

```solidity
event MessageSent(bytes32 indexed id, address indexed sender, address indexed recipient, string senderChain, string recipientChain, string contentCID, uint256 timestamp);
event MessageRead(bytes32 indexed id, address indexed reader);
function getInbox(address user, uint256 offset, uint256 limit) view returns (Message[] memory);
function getOutbox(address user, uint256 offset, uint256 limit) view returns (Message[] memory);
```

### 13.2 API-level consistency
Frontend và backend phải dùng thống nhất:
- Contract address theo từng env (dev/testnet/mainnet).
- Cùng version ABI.
- Cùng mapping fields cho `Message`.

---

## 14. Nâng cấp đề xuất cho code v1 (priority)

## P0 - bắt buộc trước mainnet
- Chuyển revert string sang custom errors.
- Chuẩn hóa messageId theo công thức hardening.
- Thêm cap cho `limit` trong pagination.
- Bổ sung test matrix đầy đủ và fuzz tests.

## P1 - nên làm sớm
- Emit event khi pause/unpause (nếu cần tracking governance).
- Bổ sung indexed field/tối ưu event cho analytics.

## P2 - optional
- Refactor struct giảm gas (hash fields thay cho string).

---

## 15. Kết luận
Bản v2 này làm rõ toàn bộ phần smart contract theo hướng triển khai thực tế:
- Rõ boundary on-chain/off-chain.
- Rõ Arc-specific constraints.
- Rõ event/indexer contract.
- Rõ security invariants và test strategy.
- Rõ checklist deploy/audit trước mainnet.

Nếu muốn, bước tiếp theo có thể là cập nhật luôn code Solidity + test theo danh sách P0 để SPEC và implementation đồng bộ ngay.
