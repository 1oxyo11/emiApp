package cn.emi;

import java.time.*;
import java.util.*;
import static cn.emi.Mood.*;

public class MoodChecks {
    static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }

    public static void main(String[] args) {
        for (int i=1;i<=5;i++) check(energy(i)==25*(i-1));
        for (int invalid : new int[]{0,6}) {
            try { energy(invalid); throw new AssertionError(); }
            catch (IllegalArgumentException expected) { /* out of bounds */ }
        }
        LocalDate start=LocalDate.parse("2026-12-28");
        Instant t=Instant.parse("2026-12-27T16:00:00Z");
        check(midnight(start).equals(t));
        var week=summarize(start,List.of(entry(t.minusSeconds(1),50),entry(t,0),entry(t.plusSeconds(1),25),
            entry(t.plusSeconds(604799),100),entry(t.plusSeconds(604800),75)));
        check(week.count()==3 && week.days().size()==7);
        check(week.days().getFirst().meanEnergy()==12.5);
        check(week.days().getLast().meanEnergy()==100);
        check(week.days().get(1).meanEnergy()==null);
        check(summarize(start,List.of()).count()==0);
        try { summarize(start.plusDays(1),List.of()); throw new AssertionError(); }
        catch (IllegalArgumentException expected) { /* not Monday */ }
        System.out.println("PASS rating, bounds, Shanghai time, cross-year week, mean, empty days");
    }

    private static Entry entry(Instant at,int score) {
        return new Entry(UUID.randomUUID(),score,Set.of(Tag.CALM),at);
    }
}
