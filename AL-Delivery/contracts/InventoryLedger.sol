pragma solidity ^0.8.24;

import "./IALDelivery.sol";

contract InventoryLedger {
    IActorRegistry public immutable actorRegistry;
    IProductCatalog public immutable productCatalog;
    address public workflow;

    mapping(address => mapping(bytes32 => uint256)) private inventory;
    mapping(address => mapping(bytes32 => uint256)) private reservedInventory;
    mapping(address => mapping(bytes32 => bool)) private inventoryInitialized;

    event WorkflowConfigured(address indexed workflow);
    event OpeningInventoryRecorded(
        address indexed account,
        bytes32 indexed productId,
        uint256 quantity
    );
    event InventoryReserved(address indexed account, bytes32 indexed productId, uint256 quantity);
    event ReservationReleased(
        address indexed account,
        bytes32 indexed productId,
        uint256 quantity
    );
    event InventorySettled(
        address indexed sender,
        address indexed receiver,
        bytes32 indexed productId,
        uint256 quantity,
        uint256 senderBalance,
        uint256 receiverBalance
    );

    modifier onlyCentralOperator() {
        require(msg.sender == actorRegistry.centralOperator(), "Vetem operatori qendror");
        _;
    }

    modifier onlyWorkflow() {
        require(msg.sender == workflow, "Vetem kontrata e rrjedhes");
        _;
    }

    constructor(address actorRegistryAddress, address productCatalogAddress) {
        require(actorRegistryAddress != address(0), "Regjistri i aktoreve mungon");
        require(productCatalogAddress != address(0), "Katalogu mungon");
        actorRegistry = IActorRegistry(actorRegistryAddress);
        productCatalog = IProductCatalog(productCatalogAddress);
    }

    function setWorkflow(address workflowAddress) external onlyCentralOperator {
        require(workflow == address(0), "Rrjedha eshte konfiguruar");
        require(workflowAddress != address(0), "Adrese e pavlefshme");
        workflow = workflowAddress;
        emit WorkflowConfigured(workflowAddress);
    }

    function initializeInventoryBatch(
        address account,
        bytes32[] calldata productIds,
        uint256[] calldata quantities
    ) external onlyCentralOperator {
        require(actorRegistry.isActiveParticipant(account), "Pjesemarres joaktiv");
        require(productIds.length == quantities.length, "Gjatesi te ndryshme");
        require(productIds.length > 0, "Nuk ka produkte");

        for (uint256 i = 0; i < productIds.length; i++) {
            bytes32 productId = productIds[i];
            require(productCatalog.isActiveProduct(productId), "Produkt joaktiv");
            require(!inventoryInitialized[account][productId], "Inventari eshte inicializuar");

            inventoryInitialized[account][productId] = true;
            inventory[account][productId] = quantities[i];
            emit OpeningInventoryRecorded(account, productId, quantities[i]);
        }
    }

    // KF-AD-04, KF-AD-05 dhe KJF-AD-05
    function reserve(address account, bytes32 productId, uint256 quantity) external onlyWorkflow {
        require(quantity > 0, "Sasi e pavlefshme");
        require(getAvailableInventory(account, productId) >= quantity, "Sasi e pamjaftueshme");

        reservedInventory[account][productId] += quantity;
        emit InventoryReserved(account, productId, quantity);
    }

    function release(address account, bytes32 productId, uint256 quantity) external onlyWorkflow {
        require(reservedInventory[account][productId] >= quantity, "Rezervim i pamjaftueshem");
        reservedInventory[account][productId] -= quantity;
        emit ReservationReleased(account, productId, quantity);
    }

    function settle(
        address sender,
        address receiver,
        bytes32 productId,
        uint256 quantity
    ) external onlyWorkflow returns (uint256 senderBalance, uint256 receiverBalance) {
        require(reservedInventory[sender][productId] >= quantity, "Rezervim i pamjaftueshem");
        require(inventory[sender][productId] >= quantity, "Inventar i pamjaftueshem");

        reservedInventory[sender][productId] -= quantity;
        inventory[sender][productId] -= quantity;
        inventoryInitialized[receiver][productId] = true;
        inventory[receiver][productId] += quantity;

        senderBalance = inventory[sender][productId];
        receiverBalance = inventory[receiver][productId];

        emit InventorySettled(
            sender,
            receiver,
            productId,
            quantity,
            senderBalance,
            receiverBalance
        );
    }

    function getInventory(address account, bytes32 productId) public view returns (uint256) {
        return inventory[account][productId];
    }

    function getReservedInventory(
        address account,
        bytes32 productId
    ) external view returns (uint256) {
        return reservedInventory[account][productId];
    }

    function getAvailableInventory(
        address account,
        bytes32 productId
    ) public view returns (uint256) {
        return inventory[account][productId] - reservedInventory[account][productId];
    }
}
