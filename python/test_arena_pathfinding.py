import unittest

from arena_pathfinding import choose_minimax_step, find_next_cell, run


class ArenaPathfindingTests(unittest.TestCase):
    def test_returns_first_step_on_shortest_route(self):
        self.assertEqual(find_next_cell(0, 11, 4, 3, set()), 4)

    def test_routes_around_blocked_cells(self):
        self.assertEqual(find_next_cell(0, 2, 3, 2, {1}), 3)

    def test_returns_none_when_goal_is_unreachable(self):
        self.assertIsNone(find_next_cell(0, 2, 3, 2, {1, 3, 4, 5}))

    def test_returns_goal_when_already_there(self):
        self.assertEqual(find_next_cell(7, 7, 4, 2, set()), 7)

    def test_vertical_only_path_cannot_change_columns(self):
        self.assertIsNone(find_next_cell(0, 1, 4, 2, set(), vertical_only=True))

    def test_minimax_moves_toward_goal_when_no_threats_are_present(self):
        self.assertEqual(choose_minimax_step(17, 20, [], 16, 10, 4), 18)

    def test_minimax_avoids_a_threat_occupying_the_direct_route(self):
        next_cell = choose_minimax_step(17, 20, [18, 19], 16, 10, 4)
        self.assertNotEqual(next_cell, 18)
        self.assertEqual(abs(next_cell // 16 - 1) + abs(next_cell % 16 - 2), 2)

    def test_minimax_stays_inside_allowed_columns(self):
        next_cell = choose_minimax_step(4, 20, [], 16, 10, 4)
        self.assertEqual(next_cell, 20)
        self.assertLessEqual(next_cell % 16, 4)

    def test_autopilot_request_runs_without_astar_path_batch(self):
        result = run({
            "columns": 16,
            "rows": 10,
            "autopilot": {
                "startCell": 17,
                "goalCell": 20,
                "threatCells": [],
                "maxColumn": 4,
            },
        })
        self.assertEqual(result["autopilot"]["nextCell"], 18)


if __name__ == "__main__":
    unittest.main()
