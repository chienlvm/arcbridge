// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title MessengerContract
 * @dev Cross-chain messaging contract for Arc Network.
 * Stores message metadata and IPFS CIDs.
 */
contract MessengerContract is ReentrancyGuard, Ownable, Pausable {
    error InsufficientFee(uint256 requiredFee, uint256 sentFee);
    error InvalidRecipient();
    error EmptyContentCID();
    error MessageNotFound(bytes32 messageId);
    error UnauthorizedReader(address caller, address recipient);
    error NoFeesToWithdraw();
    error PageLimitExceeded(uint256 requested, uint256 maxAllowed);
    error NativeTransferFailed();

    uint256 public constant MAX_PAGE_SIZE = 100;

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

    // Storage
    mapping(bytes32 => Message) public messages;
    mapping(address => bytes32[]) public inbox;
    mapping(address => bytes32[]) public outbox;
    mapping(address => uint256) private userNonces;

    // Fees in native USDC (18 decimals)
    uint256 public messageFee = 0;

    // Events
    event MessageSent(
        bytes32 indexed id,
        address indexed sender,
        address indexed recipient,
        string senderChain,
        string recipientChain,
        string contentCID,
        uint256 timestamp
    );
    event MessageSentAnalytics(
        bytes32 indexed id,
        address indexed sender,
        address indexed recipient,
        bytes32 senderChainHash,
        bytes32 recipientChainHash,
        bytes32 contentCIDHash,
        uint256 timestamp
    );
    event MessageRead(bytes32 indexed id, address indexed reader);
    event MessageFeeUpdated(uint256 oldFee, uint256 newFee);
    event FeesWithdrawn(address indexed owner, uint256 amount);
    event ContractPaused(address indexed account);
    event ContractUnpaused(address indexed account);

    constructor(address initialOwner) Ownable(initialOwner) {}

    /**
     * @dev Sends a message to a recipient.
     * @param recipient The address of the recipient.
     * @param recipientChain The name of the destination chain.
     * @param senderChain The name of the source chain.
     * @param contentCID The IPFS CID of the message content.
     * @param subject The subject of the message (optional).
     */
    function sendMessage(
        address recipient,
        string calldata recipientChain,
        string calldata senderChain,
        string calldata contentCID,
        string calldata subject
    ) external payable whenNotPaused nonReentrant returns (bytes32) {
        if (msg.value < messageFee) revert InsufficientFee(messageFee, msg.value);
        if (recipient == address(0)) revert InvalidRecipient();
        if (bytes(contentCID).length == 0) revert EmptyContentCID();

        // Generate unique message ID
        uint256 currentNonce = userNonces[msg.sender]++;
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

        Message memory newMessage = Message({
            id: messageId,
            sender: msg.sender,
            senderChain: senderChain,
            recipient: recipient,
            recipientChain: recipientChain,
            contentCID: contentCID,
            subject: subject,
            timestamp: block.timestamp,
            isRead: false
        });

        messages[messageId] = newMessage;
        inbox[recipient].push(messageId);
        outbox[msg.sender].push(messageId);

        emit MessageSent(
            messageId,
            msg.sender,
            recipient,
            senderChain,
            recipientChain,
            contentCID,
            block.timestamp
        );
        emit MessageSentAnalytics(
            messageId,
            msg.sender,
            recipient,
            keccak256(bytes(senderChain)),
            keccak256(bytes(recipientChain)),
            keccak256(bytes(contentCID)),
            block.timestamp
        );

        // Refund excess fee
        if (msg.value > messageFee) {
            (bool refunded,) = payable(msg.sender).call{value: msg.value - messageFee}("");
            if (!refunded) revert NativeTransferFailed();
        }

        return messageId;
    }

    /**
     * @dev Marks a message as read. Only the recipient can call this.
     * @param messageId The unique ID of the message.
     */
    function markAsRead(bytes32 messageId) external whenNotPaused {
        Message storage msgRef = messages[messageId];
        if (msgRef.id == bytes32(0)) revert MessageNotFound(messageId);
        if (msg.sender != msgRef.recipient) {
            revert UnauthorizedReader(msg.sender, msgRef.recipient);
        }
        
        if (!msgRef.isRead) {
            msgRef.isRead = true;
            emit MessageRead(messageId, msg.sender);
        }
    }

    /**
     * @dev Returns the inbox for a user with pagination.
     */
    function getInbox(address user, uint256 offset, uint256 limit)
        external
        view
        returns (Message[] memory)
    {
        return _paginateMessages(inbox[user], offset, limit);
    }

    /**
     * @dev Returns the outbox for a user with pagination.
     */
    function getOutbox(address user, uint256 offset, uint256 limit)
        external
        view
        returns (Message[] memory)
    {
        return _paginateMessages(outbox[user], offset, limit);
    }

    function _paginateMessages(bytes32[] storage ids, uint256 offset, uint256 limit)
        internal
        view
        returns (Message[] memory)
    {
        if (limit > MAX_PAGE_SIZE) revert PageLimitExceeded(limit, MAX_PAGE_SIZE);

        uint256 total = ids.length;
        if (offset >= total || limit == 0) return new Message[](0);

        uint256 end = offset + limit;
        if (end > total) end = total;

        uint256 size = end - offset;
        Message[] memory result = new Message[](size);

        for (uint256 i = 0; i < size; i++) {
            result[i] = messages[ids[offset + i]];
        }

        return result;
    }

    // Admin functions

    function setFee(uint256 newFee) external onlyOwner {
        uint256 oldFee = messageFee;
        messageFee = newFee;
        emit MessageFeeUpdated(oldFee, newFee);
    }

    function withdrawFees() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoFeesToWithdraw();

        (bool sent,) = payable(owner()).call{value: balance}("");
        if (!sent) revert NativeTransferFailed();

        emit FeesWithdrawn(owner(), balance);
    }

    function pause() external onlyOwner {
        _pause();
        emit ContractPaused(msg.sender);
    }

    function unpause() external onlyOwner {
        _unpause();
        emit ContractUnpaused(msg.sender);
    }
}
