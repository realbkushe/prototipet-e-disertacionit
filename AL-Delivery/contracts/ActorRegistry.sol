pragma solidity ^0.8.24;

contract ActorRegistry {
    struct Business {
        string nipt;
        string name;
        bool active;
        bool exists;
        uint64 registeredAt;
    }

    address public immutable centralOperator;

    mapping(address => Business) private businesses;
    mapping(bytes32 => address) private businessByNiptHash;
    address[] private businessAccounts;

    event BusinessRegistered(
        address indexed account,
        string nipt,
        string name,
        uint64 registeredAt
    );

    event BusinessStatusChanged(address indexed account, bool active, uint64 changedAt);

    modifier onlyCentralOperator() {
        require(msg.sender == centralOperator, "Vetem operatori qendror");
        _;
    }

    constructor() {
        centralOperator = msg.sender;
    }

    function registerBusiness(
        address account,
        string calldata nipt,
        string calldata name
    ) external onlyCentralOperator {
        require(account != address(0), "Adrese e pavlefshme");
        require(account != centralOperator, "Operatori nuk regjistrohet si biznes");
        require(!businesses[account].exists, "Biznesi ekziston");
        require(bytes(nipt).length > 0, "NIPT-i kerkohet");
        require(bytes(name).length > 0, "Emri kerkohet");

        bytes32 niptHash = keccak256(bytes(nipt));
        require(businessByNiptHash[niptHash] == address(0), "NIPT-i ekziston");

        uint64 registeredAt = uint64(block.timestamp);
        businesses[account] = Business({
            nipt: nipt,
            name: name,
            active: true,
            exists: true,
            registeredAt: registeredAt
        });
        businessByNiptHash[niptHash] = account;
        businessAccounts.push(account);

        emit BusinessRegistered(account, nipt, name, registeredAt);
    }

    function setBusinessStatus(address account, bool active) external onlyCentralOperator {
        require(businesses[account].exists, "Biznesi nuk ekziston");
        businesses[account].active = active;
        emit BusinessStatusChanged(account, active, uint64(block.timestamp));
    }

    function getBusiness(
        address account
    )
        external
        view
        returns (
            string memory nipt,
            string memory name,
            bool active,
            bool exists,
            uint64 registeredAt
        )
    {
        Business storage business = businesses[account];
        return (
            business.nipt,
            business.name,
            business.active,
            business.exists,
            business.registeredAt
        );
    }

    function getBusinessAccountByNipt(string calldata nipt) external view returns (address) {
        return businessByNiptHash[keccak256(bytes(nipt))];
    }

    function getBusinessAccounts() external view returns (address[] memory) {
        return businessAccounts;
    }

    function isActiveBusiness(address account) external view returns (bool) {
        Business storage business = businesses[account];
        return business.exists && business.active;
    }

    function isActiveParticipant(address account) external view returns (bool) {
        if (account == centralOperator) return true;
        Business storage business = businesses[account];
        return business.exists && business.active;
    }
}
