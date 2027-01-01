package cn.emi;

import java.time.*;
import java.util.*;

final class Mood {
    static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    enum Tag { HAPPY, CALM, ANXIOUS, SAD, TIRED, ANGRY }
    record Entry(UUID id, int energy, Set<Tag> tags, Instant createdAt) {}
    record Day(LocalDate date, int count, Double meanEnergy) {}
    record Week(LocalDate start, int count, List<Day> days) {}

    static int energy(int rating) {
        if (rating < 1 || rating > 5) throw new IllegalArgumentException("rating");
        return (rating - 1) * 25;
    }

    static Instant midnight(LocalDate date) {
        return date.atStartOfDay(ZONE).toInstant();
    }

    static Week summarize(LocalDate monday, List<Entry> entries) {
        if (monday.getDayOfWeek() != DayOfWeek.MONDAY) throw new IllegalArgumentException("Monday required");
        var stats = new TreeMap<LocalDate, IntSummaryStatistics>();
        for (int i = 0; i < 7; i++) stats.put(monday.plusDays(i), new IntSummaryStatistics());
        for (var entry : entries) {
            var day = stats.get(entry.createdAt().atZone(ZONE).toLocalDate());
            if (day != null) day.accept(entry.energy());
        }
        var days = stats.entrySet().stream().map(e -> new Day(e.getKey(),
            (int)e.getValue().getCount(), e.getValue().getCount() == 0 ? null : e.getValue().getAverage())).toList();
        return new Week(monday, days.stream().mapToInt(Day::count).sum(), days);
    }
}
