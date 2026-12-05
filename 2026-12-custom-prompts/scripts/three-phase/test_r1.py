import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import r1


def item(i, sev, behaves):
    return {"item_id": i, "severity": sev, "behaves": behaves}


class R1(unittest.TestCase):
    def test_ranks_average_ties(self):
        self.assertEqual(r1.ranks([3, 1, 3, 2]), [3.5, 1.0, 3.5, 2.0])

    def test_rank_sum_orders_by_behaves_and_severity(self):
        items = [item("a", "low", 1), item("b", "high", 4), item("c", "medium", 3)]
        r1.score(items)
        self.assertEqual([o["item_id"] for o in sorted(items, key=lambda o: o["r1_rank"])], ["b", "c", "a"])
        self.assertEqual([o["r1_rank"] for o in items], [3, 1, 2])

    def test_severity_breaks_a_behaves_tie(self):
        items = [item("a", "low", 3), item("b", "high", 3)]
        r1.score(items)
        self.assertEqual(items[1]["r1_rank"], 1)

    def test_tail_is_thirty_percent_rounded_half_up(self):
        self.assertEqual([r1.tail_size(n) for n in (0, 1, 2, 3, 4, 5, 10)], [0, 0, 1, 1, 1, 2, 3])

    def test_at_least_one_stays(self):
        self.assertEqual(r1.tail_size(1), 0)
        self.assertEqual(r1.tail_size(2), 1)

    def test_cut_marks_lowest_as_tail_and_later_item_loses_a_tie(self):
        items = [item("a", "low", 3), item("b", "low", 3), item("c", "high", 4), item("d", "high", 4)]
        r1.score(items)
        r1.cut(items)
        self.assertEqual({o["item_id"]: o["kept"] for o in items}, {"a": True, "b": False, "c": True, "d": True})

    def test_single_candidate_stays(self):
        items = [item("a", "low", 0)]
        r1.score(items)
        r1.cut(items)
        self.assertTrue(items[0]["kept"])


if __name__ == "__main__":
    unittest.main()
