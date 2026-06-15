package com.example.relationshipgraph.model.enums;

public enum AccountStatus {
    ACCSTATNEW("New Account"),
    ACCSTATACTIVE("Active Account"),
    ACCSTATFROZEN("Frozen Account"),
    ACCSTATCLOSED("Closed Account"),
    ACCSTATDORMANT("Dormant Account"),
    ACCSTATUNCLAIMED("Unclaimed Account"),
    ACCSTATINACTIVE("Inactive Account"),
    ACCSTATPENDING("Pending Account"),
    ACCSTATREJECTED("Rejected Account"),
    ACCSTATDRAFT("Draft Account"),
    ACCSTATTERMINATED("Terminated Account"),
    ACCSTATPURGED("Purged Account"),
    ACCSTATFROZEN_ST("Frozen Account"),
    ACCSTATHOLD("Hold Account"),
    ACCSTATPLEDGE("Pledge Account"),
    ACCTSTATACTIVE("Active Account"),
    ACCTSTATCLOSED("Closed Account");

    private final String description;

    AccountStatus(String description) {
        this.description = description;
    }

    public String getDescription() {
        return description;
    }

    public String getCode() {
        return name();
    }
}
