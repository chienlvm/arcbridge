// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {MessengerContract} from "../src/MessengerContract.sol";

contract MessengerContractTest is Test {
    MessengerContract public messenger;
    address public owner = address(0xDEADBEEF);
    address public alice = address(0x2222);
    address public bob = address(0x3333);

    function setUp() public {
        vm.prank(owner);
        messenger = new MessengerContract(owner);
    }

    function test_SendMessage() public {
        vm.prank(alice);
        bytes32 msgId = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        (
            bytes32 id,
            address sender,
            string memory senderChain,
            address recipient,
            string memory recipientChain,
            string memory contentCID,
            string memory subject,
            uint256 timestamp,
            bool isRead
        ) = messenger.messages(msgId);

        assertEq(id, msgId);
        assertEq(sender, alice);
        assertEq(recipient, bob);
        assertEq(contentCID, "QmContentCID");
        assertEq(isRead, false);
        assertEq(senderChain, "Ethereum");
        assertEq(recipientChain, "Arc");
        assertEq(subject, "Hello Bob");
        assertGt(timestamp, 0);
    }

    function test_SendMessage_UsesHardenedMessageId() public {
        vm.prank(alice);
        bytes32 msgId = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        bytes32 expected = keccak256(
            abi.encode(
                block.chainid,
                address(messenger),
                alice,
                bob,
                uint256(0),
                keccak256(bytes("QmContentCID"))
            )
        );

        assertEq(msgId, expected);
    }

    function test_SendMessage_RevertOnInvalidRecipient() public {
        vm.expectRevert(MessengerContract.InvalidRecipient.selector);
        vm.prank(alice);
        messenger.sendMessage(
            address(0),
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );
    }

    function test_SendMessage_RevertOnEmptyContentCid() public {
        vm.expectRevert(MessengerContract.EmptyContentCID.selector);
        vm.prank(alice);
        messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "",
            "Hello Bob"
        );
    }

    function test_SendMessage_RevertOnInsufficientFee() public {
        vm.prank(owner);
        messenger.setFee(0.1 ether);

        vm.deal(alice, 1 ether);
        vm.expectRevert(
            abi.encodeWithSelector(
                MessengerContract.InsufficientFee.selector,
                0.1 ether,
                0.01 ether
            )
        );
        vm.prank(alice);
        messenger.sendMessage{value: 0.01 ether}(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );
    }

    function test_SendMessageWithFee() public {
        vm.prank(owner);
        messenger.setFee(0.1 ether);

        vm.deal(alice, 1 ether);
        vm.prank(alice);
        messenger.sendMessage{value: 0.1 ether}(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        assertEq(address(messenger).balance, 0.1 ether);
    }

    function test_SendMessageWithRefund() public {
        vm.prank(owner);
        messenger.setFee(0.1 ether);

        vm.deal(alice, 1 ether);
        vm.prank(alice);
        messenger.sendMessage{value: 0.5 ether}(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        assertEq(address(messenger).balance, 0.1 ether);
        assertEq(alice.balance, 0.9 ether);
    }

    function test_MarkAsRead() public {
        vm.prank(alice);
        bytes32 msgId = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        vm.prank(bob);
        messenger.markAsRead(msgId);

        (,,,,,,,, bool isRead) = messenger.messages(msgId);
        assertEq(isRead, true);
    }

    function test_MarkAsRead_Idempotent() public {
        vm.prank(alice);
        bytes32 msgId = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        vm.prank(bob);
        messenger.markAsRead(msgId);

        vm.prank(bob);
        messenger.markAsRead(msgId);

        (,,,,,,,, bool isRead) = messenger.messages(msgId);
        assertEq(isRead, true);
    }

    function test_MarkAsRead_RevertIfMessageMissing() public {
        bytes32 unknownId = keccak256("missing");
        vm.expectRevert(
            abi.encodeWithSelector(MessengerContract.MessageNotFound.selector, unknownId)
        );
        vm.prank(bob);
        messenger.markAsRead(unknownId);
    }

    function test_MarkAsRead_RevertIfNotRecipient() public {
        vm.prank(alice);
        bytes32 msgId = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );

        vm.expectRevert(
            abi.encodeWithSelector(
                MessengerContract.UnauthorizedReader.selector,
                alice,
                bob
            )
        );
        vm.prank(alice); // Alice is sender, not recipient
        messenger.markAsRead(msgId);
    }

    function test_Pagination() public {
        for (uint256 i = 0; i < 10; i++) {
            vm.prank(alice);
            messenger.sendMessage(bob, "Arc", "Ethereum", "CID", "Subject");
        }

        MessengerContract.Message[] memory inbox = messenger.getInbox(bob, 0, 5);
        assertEq(inbox.length, 5);

        inbox = messenger.getInbox(bob, 8, 5);
        assertEq(inbox.length, 2);
    }

    function test_Pagination_OffsetGreaterThanTotalReturnsEmpty() public {
        vm.prank(alice);
        messenger.sendMessage(bob, "Arc", "Ethereum", "CID", "Subject");

        MessengerContract.Message[] memory inbox = messenger.getInbox(bob, 5, 10);
        assertEq(inbox.length, 0);
    }

    function test_Pagination_LimitZeroReturnsEmpty() public {
        vm.prank(alice);
        messenger.sendMessage(bob, "Arc", "Ethereum", "CID", "Subject");

        MessengerContract.Message[] memory inbox = messenger.getInbox(bob, 0, 0);
        assertEq(inbox.length, 0);
    }

    function test_Pagination_RevertIfLimitTooLarge() public {
        vm.expectRevert(
            abi.encodeWithSelector(MessengerContract.PageLimitExceeded.selector, 101, 100)
        );
        messenger.getInbox(bob, 0, 101);
    }

    function test_WithdrawFees() public {
        vm.prank(owner);
        messenger.setFee(0.1 ether);

        vm.deal(alice, 1 ether);
        vm.prank(alice);
        messenger.sendMessage{value: 0.1 ether}(bob, "Arc", "Ethereum", "CID", "Subject");

        uint256 ownerInitialBalance = owner.balance;
        vm.prank(owner);
        messenger.withdrawFees();

        assertEq(owner.balance, ownerInitialBalance + 0.1 ether);
    }

    function test_WithdrawFees_RevertIfZeroBalance() public {
        vm.expectRevert(MessengerContract.NoFeesToWithdraw.selector);
        vm.prank(owner);
        messenger.withdrawFees();
    }

    function test_Pause() public {
        vm.prank(owner);
        messenger.pause();

        vm.prank(alice);
        vm.expectRevert(); // Should revert due to Pausable
        messenger.sendMessage(bob, "Arc", "Ethereum", "CID", "Subject");
    }

    function test_ArcSpecific_NoCollisionWithSameTimestamp() public {
        vm.warp(2_000_000_000);

        vm.prank(alice);
        bytes32 msgId1 = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "CID-1",
            "Subject-1"
        );

        vm.warp(2_000_000_000);
        vm.prank(alice);
        bytes32 msgId2 = messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "CID-2",
            "Subject-2"
        );

        assertTrue(msgId1 != msgId2);
    }

    function test_SendMessage_EmitsAnalyticsEvent() public {
        vm.expectEmit(true, true, true, true);
        emit MessengerContract.MessageSentAnalytics(
            keccak256(
                abi.encode(
                    block.chainid,
                    address(messenger),
                    alice,
                    bob,
                    uint256(0),
                    keccak256(bytes("QmContentCID"))
                )
            ),
            alice,
            bob,
            keccak256(bytes("Ethereum")),
            keccak256(bytes("Arc")),
            keccak256(bytes("QmContentCID")),
            block.timestamp
        );

        vm.prank(alice);
        messenger.sendMessage(
            bob,
            "Arc",
            "Ethereum",
            "QmContentCID",
            "Hello Bob"
        );
    }

    function test_Pause_EmitsGovernanceEvent() public {
        vm.expectEmit(true, false, false, false);
        emit MessengerContract.ContractPaused(owner);

        vm.prank(owner);
        messenger.pause();
    }

    function test_Unpause_EmitsGovernanceEvent() public {
        vm.prank(owner);
        messenger.pause();

        vm.expectEmit(true, false, false, false);
        emit MessengerContract.ContractUnpaused(owner);

        vm.prank(owner);
        messenger.unpause();
    }
}
