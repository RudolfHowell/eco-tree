// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, euint64, ebool, externalEuint32, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/**
 * @title EcoTree
 * @notice All-in-one contract for EcoTree use case using Zama fhEVM APIs.
 *         This contract mirrors the official usage style:
 *          - All private values are stored as encrypted handles (euint32/euint64)
 *          - Public read returns only encrypted handles; decryption is done client-side via Relayer SDK
 *          - State updates accept encrypted inputs validated by input proof
 */
contract EcoTree is SepoliaConfig {
    // User data encrypted on-chain
    struct UserData {
        // Total carbon points for the user (encrypted)
        euint64 carbonPoints;
        // Number of trees claimed (encrypted)
        euint32 treeCount;
    }

    // Simple NFT-like incremental id to represent trees (no ERC721 boilerplate to keep single-file scope)
    uint256 private _nextTreeId = 1;

    // Mapping from tree id to owner
    mapping(uint256 => address) public treeOwner;

    // Encrypted per-user data
    mapping(address => UserData) private _userData;

    // Global encrypted leaderboard top score (for demo). In a full app you'd manage arrays.
    euint64 private _topScore;

    constructor() {
        // Initialize global leaderboard score to encrypted zero and grant contract read rights
        _topScore = FHE.asEuint64(0);
        FHE.allowThis(_topScore);
    }

    /**
     * @dev Returns encrypted user carbon points handle
     */
    function getUserCarbon(address user) external view returns (euint64) {
        return _userData[user].carbonPoints;
    }

    /**
     * @dev Returns encrypted user tree count handle
     */
    function getUserTreeCount(address user) external view returns (euint32) {
        return _userData[user].treeCount;
    }

    /**
     * @dev Returns the encrypted top score for leaderboard (max carbon)
     */
    function getTopScore() external view returns (euint64) {
        return _topScore;
    }

    /**
     * @notice Claim a new tree. Increments encrypted tree counter by 1 and mints a new tree id.
     *         Also grants reading rights to sender and contract for updated values.
     */
    function claimTree() external returns (uint256 treeId) {
        treeId = _nextTreeId++;
        treeOwner[treeId] = msg.sender;

        euint32 one = FHE.asEuint32(1);

        // Increment encrypted tree count
        _userData[msg.sender].treeCount = FHE.add(_userData[msg.sender].treeCount, one);

        // Allow reading to this contract and the user for frontend decryption
        FHE.allowThis(_userData[msg.sender].treeCount);
        FHE.allow(_userData[msg.sender].treeCount, msg.sender);
    }

    /**
     * @notice Add encrypted carbon points to the user. Frontend encrypts value with Relayer SDK.
     * @param input the encrypted value
     * @param inputProof input proof from Relayer SDK
     */
    function addCarbon(externalEuint64 input, bytes calldata inputProof) external {
        euint64 v = FHE.fromExternal(input, inputProof);
        _userData[msg.sender].carbonPoints = FHE.add(_userData[msg.sender].carbonPoints, v);

        // Ensure the contract has read access before comparing and selecting
        FHE.allowThis(_userData[msg.sender].carbonPoints);
        FHE.allowThis(_topScore);

        // Maintain a simple "top score"
        // if (carbonPoints > top) top = carbonPoints
        ebool isGreater = FHE.gt(_userData[msg.sender].carbonPoints, _topScore);
        _topScore = FHE.select(isGreater, _userData[msg.sender].carbonPoints, _topScore);

        FHE.allow(_userData[msg.sender].carbonPoints, msg.sender);
        FHE.allowThis(_topScore);
    }

    /**
     * @notice Reduce encrypted carbon points (e.g., redeem). Prevent underflow by clamping at 0 via select.
     */
    function redeemCarbon(externalEuint64 input, bytes calldata inputProof) external {
        euint64 v = FHE.fromExternal(input, inputProof);
        // Attempt sub, but clamp to 0 when v > balance
        ebool willUnderflow = FHE.gt(v, _userData[msg.sender].carbonPoints);
        euint64 subbed = FHE.sub(_userData[msg.sender].carbonPoints, v);
        _userData[msg.sender].carbonPoints = FHE.select(willUnderflow, FHE.asEuint64(0), subbed);

        FHE.allowThis(_userData[msg.sender].carbonPoints);
        FHE.allow(_userData[msg.sender].carbonPoints, msg.sender);
    }

    /**
     * @notice Admin-less utility: set initial grants for user (optional helper for demos)
     *         Allows this contract and the user to decrypt their current values.
     */
    function allowUser(address user) external {
        FHE.allowThis(_userData[user].carbonPoints);
        FHE.allow(_userData[user].carbonPoints, user);
        FHE.allowThis(_userData[user].treeCount);
        FHE.allow(_userData[user].treeCount, user);
        // Grant read access to global top score as well, so user can decrypt it client-side
        FHE.allowThis(_topScore);
        FHE.allow(_topScore, user);
    }

    // Intentionally keep API minimal to mirror official template patterns
}


