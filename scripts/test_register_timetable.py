# -*- coding: utf-8 -*-
"""scripts/register_timetable.py 시험 (노션 미접속): python -X utf8 -m unittest scripts/test_register_timetable.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import register_timetable as rt  # noqa: E402

OPTIONS = {"아이": ["민수", "민서"], "과목": ["영어", "기타"], "요일": ["월요일", "화요일"], "교시": ["1교시", "2교시"]}
PERIOD = ["2027-01-04", "2027-01-19"]


def as_page(row):
    """노션이 돌려주는 모양으로 바꾼다 (select가 비면 None)"""
    props = rt.build_properties(row)
    props["수업"] = {"title": [{"plain_text": row["수업"]}]}
    for name in rt.SELECTS:
        props.setdefault(name, {"select": None})
    props.setdefault("적용 기간", {"date": None})
    return {"properties": props}


class RegisterTimetableTest(unittest.TestCase):
    def test_expand_lists_and_marker(self):
        rows = rt.expand([
            {"수업": "겨울방학", "아이": "민수", "기간": PERIOD},
            {"수업": "캠프", "아이": "민수", "과목": "영어", "요일": ["월요일", "화요일"], "교시": ["1교시", "2교시"], "기간": PERIOD},
        ], OPTIONS)
        self.assertEqual(len(rows), 5)
        self.assertEqual(set(rt.build_properties(rows[0])), {"수업", "아이", "적용 기간"})
        self.assertEqual([(r["요일"], r["교시"]) for r in rows[1:]],
                         [("월요일", "1교시"), ("월요일", "2교시"), ("화요일", "1교시"), ("화요일", "2교시")])

    def test_errors_stop_everything(self):
        good = {"수업": "캠프", "아이": "민수", "기간": PERIOD}
        for bad in [
            {**good, "과목": "태권도"},                        # 노션에 없는 선택지
            {**good, "기간": ["2027-01-19", "2027-01-04"]},    # 거꾸로
            {**good, "기간": ["2027-1-4", "2027-01-19"]},
            {**good, "기간": None},
            {"수업": "도덕", "아이": "민수", "요일": "월요일"},  # 학기 수업인데 교시 없음
            {**good, "수업": " "},
            {**good, "아이": ""},
            {**good, "요일": []},
            {**good, "교시": ["1교시", ""]},
            {**good, "메모": 9},
            {**good, "시간": "9시"},                           # 모르는 칸
        ]:
            with self.assertRaises(SystemExit, msg=str(bad)):
                rt.expand([good, bad], OPTIONS)
        with self.assertRaises(SystemExit):
            rt.expand([], OPTIONS)

    def test_registered_row_is_recognized(self):
        rows = rt.expand([
            {"수업": "겨울방학", "아이": "민수", "기간": PERIOD},
            {"수업": "월요 1교시 영어", "아이": "민수", "과목": "영어", "요일": "월요일", "교시": "1교시"},
        ], OPTIONS)
        for row in rows:
            self.assertEqual(rt.page_key(as_page(row)), rt.row_key(row))
        other = {**rows[0], "기간": ("2027-07-20", "2027-08-20")}
        self.assertNotEqual(rt.row_key(other), rt.row_key(rows[0]), "기간이 다르면 다른 행")


if __name__ == "__main__":
    unittest.main()
