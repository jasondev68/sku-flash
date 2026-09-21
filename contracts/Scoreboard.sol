// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title Scoreboard - simple score submission contract
contract Scoreboard {
    // best score per account
    mapping(address => uint256) public bestScore;

    event ScoreSubmitted(address indexed user, uint256 score, uint256 previous);

    /// submit a score; only updates if higher than current best
    function submitScore(uint256 score) external {
        uint256 prev = bestScore[msg.sender];
        if (score > prev) {
            bestScore[msg.sender] = score;
        }
        emit ScoreSubmitted(msg.sender, score, prev);
    }

    /// helper to fetch caller best (not necessary but handy)
    function myBest() external view returns (uint256) {
        return bestScore[msg.sender];
    }
}
