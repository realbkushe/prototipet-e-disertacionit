pragma solidity ^0.8.24;
import "../types/RecordTypes.sol";
interface IHiveDataLedger {
    function getRecord(bytes32) external view returns (ProductionRecord memory);
}
