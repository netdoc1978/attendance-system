# -*- coding: utf-8 -*-
"""
职工导入模板生成脚本
使用 openpyxl 生成带科室下拉验证的 Excel 模板
"""
import openpyxl
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
import sys
import os

def generate_template(output_path: str):
    """生成职工导入 Excel 模板"""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = '职工导入模板'

    # ========== 表头样式 ==========
    header_font = Font(bold=True, size=11)
    header_fill = PatternFill(start_color='D9E1F2', end_color='D9E1F2', fill_type='solid')
    center_align = Alignment(horizontal='center', vertical='center', wrap_text=True)
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )

    header = ['职工编号', '姓名', '性别', '科室', '入职日期', '身份证号', '联系电话', '工龄（可选）']
    col_widths = [14, 10, 8, 18, 14, 20, 14, 14]

    for col_idx, (h, width) in enumerate(zip(header, col_widths), start=1):
        cell = ws.cell(row=1, column=col_idx, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = center_align
        cell.border = thin_border
        ws.column_dimensions[cell.column_letter].width = width

    ws.row_dimensions[1].height = 30

    # ========== 示例数据 ==========
    # 身份证号前加空格，强制 Excel 存储为文本
    example1 = ['EMP0001', '张三', '男', '内科', '2020-07-01', ' 230102199001011234', '13800138000', '5']
    example2 = ['', '李四', '女', '检验科', '2023-03-15', '', '', '']

    data_font = Font(size=11)
    data_align = Alignment(horizontal='center', vertical='center')
    data_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )

    for row_data in [example1, example2]:
        row_idx = ws.max_row + 1
        for col_idx, value in enumerate(row_data, start=1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.font = data_font
            cell.alignment = data_align
            cell.border = data_border
            if col_idx == 6 and value:
                cell.number_format = '@'  # 身份证号列强制文本格式

    # 设置已有数据行的行高
    for r in range(2, ws.max_row + 1):
        ws.row_dimensions[r].height = 22

    # ========== 空白行（保持格式）==========
    for row_idx in range(3, 102):  # D2:D101 范围，共100行
        for col_idx in range(1, 9):
            cell = ws.cell(row=row_idx, column=col_idx, value='')
            cell.font = data_font
            cell.alignment = data_align
            cell.border = data_border
        ws.row_dimensions[row_idx].height = 22

    # ========== 科室下拉数据验证 ==========
    depts = [
        '内科', '肝病一科', '肝病二科', '结核一科', '结核二科',
        '介入科', '门诊部', '检验科', '放射科', '超声科',
        '药局', '血透中心', '体检中心', '病案室', '传染病控制科',
        '收款处', '党委办公室', '行政办公室', '总务科', '财务科',
        '人事科', '信息科', '医务科', '护理部', '采购办',
        '科教', '经审', '质控', '班子成员'
    ]

    # openpyxl 的 formula1 接受逗号分隔的字符串
    dv = DataValidation(
        type='list',
        formula1='"' + ','.join(depts) + '"',
        allow_blank=True,
        showDropDown=False,  # False = 显示下拉箭头（Excel 默认行为）
    )
    dv.sqref = 'D2:D101'
    ws.add_data_validation(dv)

    # 设置 D 列宽
    ws.column_dimensions['D'].width = 18

    # ========== 冻结首行 ==========
    ws.freeze_panes = 'A2'

    # ========== 保存 ==========
    wb.save(output_path)
    print(f'模板已生成: {output_path}', file=sys.stderr)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('Usage: python generate_employee_template.py <output_xlsx_path>', file=sys.stderr)
        sys.exit(1)
    output = sys.argv[1]
    generate_template(output)
