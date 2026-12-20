pragma solidity ^0.8.24;
struct Batch {
    bytes32 batchId;
    bytes32[] hiveIds;
    bytes32[] recordIds;
    address producer;
    bytes32 traceRoot;
    bool closed;
    uint64 closedAt;
}
