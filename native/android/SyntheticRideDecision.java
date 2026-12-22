package com.incomeos.pilot;

/** An isolated fictional fixture, mirroring portable C01-C03/C05 only. */
public final class SyntheticRideDecision {
    public static final int VERSION=1;
    public static final class Result {
        public final String caseId;
        public final long netPaise;
        public final int cycleMinutes;
        public final double ratePaisePerHour;
        Result(String caseId,long netPaise,int cycleMinutes) {
            this.caseId=caseId;this.netPaise=netPaise;this.cycleMinutes=cycleMinutes;
            this.ratePaisePerHour=netPaise*60.0/cycleMinutes;
        }
    }
    public static Result evaluate(String id,long pay,long cost,int pickup,int work,int wait) {
        if(pay<0||cost<0||pickup<0||work<=0||wait<0)return null;
        int cycle=pickup+work+wait;
        if(cycle<=0)return null;
        return new Result(id,pay-cost,cycle);
    }
    public static Result fixture() {
        Result a=evaluate("C01",25000,6000,10,35,25), b=evaluate("C02",18000,3000,5,20,5), c=evaluate("C03",22000,5000,8,27,15);
        Result best=a;
        if(b.ratePaisePerHour>best.ratePaisePerHour)best=b;
        if(c.ratePaisePerHour>best.ratePaisePerHour)best=c;
        return best;
    }
    private SyntheticRideDecision(){}
}
