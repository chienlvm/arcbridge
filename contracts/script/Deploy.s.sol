// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console2} from "forge-std/Script.sol";
import {MessengerContract} from "../src/MessengerContract.sol";

contract DeployScript is Script {
    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployerAddress = vm.addr(deployerPrivateKey);

        console2.log("Deploying MessengerContract with deployer:", deployerAddress);

        vm.startBroadcast(deployerPrivateKey);

        MessengerContract messenger = new MessengerContract(deployerAddress);

        console2.log("MessengerContract deployed at:", address(messenger));

        vm.stopBroadcast();
    }
}
