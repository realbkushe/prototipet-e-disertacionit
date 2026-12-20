pragma solidity ^0.8.24;
interface IApiaryRegistry {
    function isAuthorizedSource(bytes32, bytes32, address) external view returns (bool);
    function isAuthorizedSeller(address) external view returns (bool);
    function isAuthorizedProducer(address) external view returns (bool);
    function hiveOwner(bytes32) external view returns (address);
}
