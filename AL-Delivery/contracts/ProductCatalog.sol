pragma solidity ^0.8.24;

contract ProductCatalog {
    struct Product {
        string name;
        bool active;
        bool exists;
    }

    address public immutable centralOperator;

    bytes32 public constant COCA_COLA_15L = keccak256("COCA_COLA_15L");
    bytes32 public constant SPRITE_15L = keccak256("SPRITE_15L");
    bytes32 public constant FANTA_15L = keccak256("FANTA_15L");

    mapping(bytes32 => Product) private products;
    bytes32[] private productIds;

    event ProductRegistered(bytes32 indexed productId, string name);
    event ProductStatusChanged(bytes32 indexed productId, bool active);

    modifier onlyCentralOperator() {
        require(msg.sender == centralOperator, "Vetem operatori qendror");
        _;
    }

    constructor() {
        centralOperator = msg.sender;
        _registerProduct(COCA_COLA_15L, "Coca-Cola 1.5L");
        _registerProduct(SPRITE_15L, "Sprite 1.5L");
        _registerProduct(FANTA_15L, "Fanta 1.5L");
    }

    function registerProduct(
        bytes32 productId,
        string calldata name
    ) external onlyCentralOperator {
        _registerProduct(productId, name);
    }

    function setProductStatus(bytes32 productId, bool active) external onlyCentralOperator {
        require(products[productId].exists, "Produkti nuk ekziston");
        products[productId].active = active;
        emit ProductStatusChanged(productId, active);
    }

    function getProduct(
        bytes32 productId
    ) external view returns (string memory name, bool active, bool exists) {
        Product storage product = products[productId];
        return (product.name, product.active, product.exists);
    }

    function getProducts()
        external
        view
        returns (bytes32[] memory ids, string[] memory names, bool[] memory active)
    {
        uint256 length = productIds.length;
        names = new string[](length);
        active = new bool[](length);

        for (uint256 i = 0; i < length; i++) {
            Product storage product = products[productIds[i]];
            names[i] = product.name;
            active[i] = product.active;
        }

        return (productIds, names, active);
    }

    function isActiveProduct(bytes32 productId) external view returns (bool) {
        Product storage product = products[productId];
        return product.exists && product.active;
    }

    function _registerProduct(bytes32 productId, string memory name) internal {
        require(productId != bytes32(0), "Identifikues i pavlefshem");
        require(bytes(name).length > 0, "Emri kerkohet");
        require(!products[productId].exists, "Produkti ekziston");

        products[productId] = Product({name: name, active: true, exists: true});
        productIds.push(productId);
        emit ProductRegistered(productId, name);
    }
}
