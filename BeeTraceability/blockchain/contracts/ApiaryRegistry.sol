pragma solidity ^0.8.24;
contract ApiaryRegistry {
    address public immutable admin = msg.sender;
    mapping(address => bool) public isAuthorizedProducer;
    mapping(address => bool) public isAuthorizedSeller;
    mapping(bytes32 => address) public producerOf;
    mapping(bytes32 => bytes32) public apiaryOf;
    mapping(bytes32 => mapping(bytes32 => address)) public sources;
    event HiveRegistered(bytes32 indexed hiveId, bytes32 indexed apiaryId);
    event SourceRegistered(bytes32 indexed hiveId, bytes32 indexed sourceId, address account);
    modifier onlyAdmin() {
        require(msg.sender == admin, "Vetem administratori");
        _;
    }
    constructor() {
        isAuthorizedProducer[msg.sender] = true;
    }
    function authorizeProducer(address account, bool enabled) external onlyAdmin {
        require(account != address(0));
        isAuthorizedProducer[account] = enabled;
    }
    function authorizeSeller(address account, bool enabled) external onlyAdmin {
        require(account != address(0));
        isAuthorizedSeller[account] = enabled;
    }
    function registerApiary(bytes32 apiaryId) external {
        require(
            isAuthorizedProducer[msg.sender] &&
                apiaryId != 0 &&
                producerOf[apiaryId] == address(0)
        );
        producerOf[apiaryId] = msg.sender;
    }
    function registerHive(bytes32 apiaryId, bytes32 hiveId) external {
        require(
            isAuthorizedProducer[msg.sender] &&
                producerOf[apiaryId] == msg.sender &&
                hiveId != 0 &&
                apiaryOf[hiveId] == 0
        );
        apiaryOf[hiveId] = apiaryId;
        emit HiveRegistered(hiveId, apiaryId);
    }
    function registerSource(bytes32 hiveId, bytes32 sourceId, address account) external {
        require(
            isAuthorizedProducer[msg.sender] &&
                producerOf[apiaryOf[hiveId]] == msg.sender &&
                sourceId != 0
        );
        sources[hiveId][sourceId] = account;
        emit SourceRegistered(hiveId, sourceId, account);
    }
    function hiveExists(bytes32 id) external view returns (bool) {
        return apiaryOf[id] != 0;
    }
    function hiveOwner(bytes32 id) external view returns (address) {
        return producerOf[apiaryOf[id]];
    }
    function isAuthorizedSource(
        bytes32 hiveId,
        bytes32 sourceId,
        address account
    ) external view returns (bool) {
        return
            account != address(0) &&
            sources[hiveId][sourceId] == account &&
            isAuthorizedProducer[producerOf[apiaryOf[hiveId]]];
    }
}
