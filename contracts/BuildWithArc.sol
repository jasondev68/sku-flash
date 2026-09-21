// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/*
  ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
  ┃     BUILD WITH ARC — by Jason        ┃
  ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
*/

contract BuildWithArc {
    uint256 public gmCount;
    mapping(address => uint256) public userGMCount;

    event JasonGM(address indexed user, uint256 totalUserGM, uint256 globalGM);
    event JasonDeploy(address indexed user, string deployType, uint256 timestamp);

    event GM(address indexed user, uint256 totalUserGM, uint256 totalGM);
    event ScoreSubmitted(address indexed user, uint256 score);

    // Gọi khi bấm nút GM
    function gm() external {
        gmCount++;
        userGMCount[msg.sender]++;
        emit JasonGM(msg.sender, userGMCount[msg.sender], gmCount);
    }

    // Gọi khi bấm nút Deploy SIMPLE / VAULT / MEMO
    function deployBase(string calldata deployType) external {
        emit JasonDeploy(msg.sender, deployType, block.timestamp);
    }

}
