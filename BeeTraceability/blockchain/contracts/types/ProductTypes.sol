pragma solidity ^0.8.24;
enum ProductStatus {
    Draft,
    Published
}
struct Product {
    bytes32 productId;
    bytes32 batchId;
    bytes32 traceRoot;
    bytes32 publicDataHash;
    string publicDataRef;
    address producer;
    address verifiedBy;
    ProductStatus status;
}
