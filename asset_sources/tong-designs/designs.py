"""個別に造形する色。汎用形の一括生成でもこの一覧を参照して上書きを防ぐ。"""
from aurora import aurora
from azure import azure
from clockwork import clockwork
from kokugen import kokugen
from ruby import ruby

DESIGNS = {
    "aurora": aurora,
    "ruby": ruby,
    "azure": azure,
    "gold": clockwork,
    "kokugen": kokugen,
}
