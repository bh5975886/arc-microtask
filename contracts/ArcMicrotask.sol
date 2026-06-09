// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Micro-tasks: requester funds a task with N slots at a reward each. Workers submit proof; requester approves to pay.
contract ArcMicrotask {
    struct Task { address requester; string title; string instructions; uint256 rewardEach; uint256 slots; uint256 filled; uint256 approved; uint256 escrow; bool active; uint256 createdAt; }
    Task[] public tasks;
    struct Submission { uint256 taskId; address worker; string proof; bool approved; bool paid; uint256 at; }
    Submission[] public submissions;
    mapping(uint256 => uint256[]) public taskSubs;
    mapping(uint256 => mapping(address => bool)) public hasSubmitted;
    mapping(address => uint256[]) public myWork;
    event TaskCreated(uint256 indexed id, address requester, uint256 rewardEach, uint256 slots);
    event Submitted(uint256 indexed subId, uint256 taskId, address worker);
    event Approved(uint256 indexed subId, uint256 reward);
    function create(string calldata title, string calldata instructions, uint256 rewardEach, uint256 slots) external payable {
        require(rewardEach > 0 && slots > 0 && msg.value == rewardEach * slots, "Fund mismatch");
        tasks.push(Task(msg.sender, title, instructions, rewardEach, slots, 0, 0, msg.value, true, block.timestamp));
        emit TaskCreated(tasks.length-1, msg.sender, rewardEach, slots);
    }
    function submit(uint256 taskId, string calldata proof) external {
        Task storage t = tasks[taskId];
        require(t.active && t.filled < t.slots && !hasSubmitted[taskId][msg.sender] && msg.sender != t.requester, "Cannot submit");
        hasSubmitted[taskId][msg.sender] = true; t.filled++;
        submissions.push(Submission(taskId, msg.sender, proof, false, false, block.timestamp));
        taskSubs[taskId].push(submissions.length-1);
        myWork[msg.sender].push(submissions.length-1);
        emit Submitted(submissions.length-1, taskId, msg.sender);
    }
    function approveSubmission(uint256 subId) external {
        Submission storage s = submissions[subId];
        Task storage t = tasks[s.taskId];
        require(msg.sender == t.requester && !s.paid, "Cannot approve");
        s.approved = true; s.paid = true; t.approved++; t.escrow -= t.rewardEach;
        (bool ok,) = payable(s.worker).call{value: t.rewardEach}(""); require(ok,"f");
        emit Approved(subId, t.rewardEach);
    }
    function close(uint256 taskId) external {
        Task storage t = tasks[taskId];
        require(msg.sender == t.requester && t.active, "Cannot close");
        t.active = false; uint256 r = t.escrow; t.escrow = 0;
        if (r > 0) { (bool ok,) = payable(t.requester).call{value: r}(""); require(ok,"f"); }
    }
    function getTask(uint256 id) external view returns (Task memory) { return tasks[id]; }
    function getSubmission(uint256 id) external view returns (Submission memory) { return submissions[id]; }
    function getTaskSubs(uint256 id) external view returns (uint256[] memory) { return taskSubs[id]; }
    function totalTasks() external view returns (uint256) { return tasks.length; }
}