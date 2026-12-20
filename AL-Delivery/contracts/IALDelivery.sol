pragma solidity ^0.8.24;

interface IActorRegistry {
    function centralOperator() external view returns (address);

    function isActiveBusiness(address account) external view returns (bool);

    function isActiveParticipant(address account) external view returns (bool);
}

interface IProductCatalog {
    function isActiveProduct(bytes32 productId) external view returns (bool);
}

interface IInventoryLedger {
    function reserve(address account, bytes32 productId, uint256 quantity) external;

    function release(address account, bytes32 productId, uint256 quantity) external;

    function settle(
        address sender,
        address receiver,
        bytes32 productId,
        uint256 quantity
    ) external returns (uint256 senderBalance, uint256 receiverBalance);

    function getInventory(address account, bytes32 productId) external view returns (uint256);

    function getAvailableInventory(
        address account,
        bytes32 productId
    ) external view returns (uint256);
}

interface IDeliveryHistory {
    function recordAction(
        uint256 requestId,
        uint8 actionCode,
        address actor,
        string calldata note,
        uint256 senderBalance,
        uint256 receiverBalance
    ) external;
}
