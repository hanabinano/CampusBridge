package com.campusbridge.task.service.impl;

import com.campusbridge.common.error.FieldValidationException;
import java.util.Set;
import java.util.regex.Pattern;

/** 与主校区地图同一米制坐标系。发布只接受公开地标和手选网格，共享只接受更粗的校内网格。 */
final class CampusGrid {
    private static final Set<String> LANDMARKS = Set.of(
            "library", "lake", "study-west", "study-east", "south", "west",
            "east", "dorm1", "dorm1-a", "dorm1-d", "dorm1-e", "dorm2",
            "dorm2-e", "dorm3", "dorm3-a", "dorm3-b", "dorm3-c", "dorm4",
            "dorm4-a", "dorm4-b", "dorm4-c", "dorm4-d", "track-east", "track-west",
            "plaza", "central", "cherry", "crabapple", "taiji", "dining-1",
            "dining-2", "dining-3", "logistics", "hospital", "dorm4-hub", "international",
            "service", "conference", "research", "training", "architecture", "gym",
            "courts", "table-tennis", "basketball", "volleyball", "west-courts", "management",
            "humanities", "mechanical", "electrical", "geology", "mining", "materials",
            "energy", "civil", "hydraulics", "water-lab", "power-lab", "mathematics",
            "medicine", "landscape", "bioscience");
    // © OpenStreetMap contributors, ODbL, way 1288935075. X 向东、Z 向南。
    private static final int[][] BOUNDARY = {
            {46, -626}, {57, -637}, {756, -752}, {767, -743}, {763, 718},
            {726, 753}, {-268, 748}, {-270, 580}, {-338, 578}, {-359, 575},
            {-384, 564}, {-407, 547}, {-552, 336}, {-598, 368}, {-767, 367},
            {-761, -343}, {-563, -409}, {-533, -416}, {-499, -421}, {-449, -424},
            {47, -424}
    };
    // 和主校区示意图的精工湖水面一致。共享网格代表一个范围，不用湖岸过滤粗略位置。
    private static final int[][] LAKE = {
            {-110, -133}, {-79, -152}, {-44, -198}, {-25, -207}, {-8, -207}, {7, -201},
            {15, -176}, {23, -164}, {39, -158}, {49, -161}, {59, -172}, {64, -195},
            {73, -205}, {86, -207}, {96, -200}, {95, -177}, {89, -144}, {88, -95},
            {92, -73}, {105, -60}, {129, -46}, {133, -30}, {139, 7}, {157, 36},
            {159, 55}, {150, 72}, {136, 86}, {127, 104}, {113, 109}, {-78, 109},
            {-94, 103}, {-101, 90}, {-105, 69}, {-102, 42}, {-104, 6}, {-111, -36},
            {-133, -63}, {-137, -79}, {-133, -107}
    };
    private static final Pattern GRID = Pattern.compile("grid:(-?[0-9]{1,3}):(-?[0-9]{1,3})");

    private CampusGrid() {
    }

    static String pin(String value, String address, String field) {
        if (value == null) {
            return null;
        }
        if (address == null || address.isBlank()) {
            throw new FieldValidationException(field, "请选择对应的公开地点");
        }
        if (LANDMARKS.contains(value)) {
            return value;
        }
        var match = GRID.matcher(value);
        if (match.matches()) {
            int x = Integer.parseInt(match.group(1));
            int z = Integer.parseInt(match.group(2));
            if (contains(x, z, 10) && !inside(x, z, LAKE)) {
                return "grid:" + x + ":" + z;
            }
        }
        throw new FieldValidationException(field, "请选择主校区内的交接点");
    }

    static boolean contains(int x, int z, int spacing) {
        if (x % spacing != 0 || z % spacing != 0 || x < -767 || x > 767 || z < -752 || z > 753) {
            return false;
        }
        return inside(x, z, BOUNDARY);
    }

    private static boolean inside(int x, int z, int[][] polygon) {
        boolean inside = false;
        int[] last = polygon[polygon.length - 1];
        for (int[] next : polygon) {
            if ((next[1] > z) != (last[1] > z)
                    && x < next[0] + (last[0] - next[0]) * (double) (z - next[1]) / (last[1] - next[1])) {
                inside = !inside;
            }
            last = next;
        }
        return inside;
    }
}
