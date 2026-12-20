pragma solidity ^0.8.24;
import "../types/BatchTypes.sol";
interface IBatchRegistry {
    function getBatch(bytes32) external view returns (Batch memory);
}
