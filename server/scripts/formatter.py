import sys
import json
import argparse
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION

def apply_formatting(doc, options, structure):
    # This is a simplified formatting engine logic
    # In a real scenario, this would be much more complex and robust
    
    # 1. Apply Header/Footer
    section = doc.sections[0]
    
    if options.get('headerText') or options.get('logoLocalPath'):
        header = section.header
        paragraph = header.paragraphs[0]
        paragraph.clear() # Clear existing
        
        if options.get('logoLocalPath'):
            run = paragraph.add_run()
            run.add_picture(options.get('logoLocalPath'), width=Inches(1.0))
            run.add_text(" ")
            
        if options.get('headerText'):
            paragraph.add_run(options.get('headerText'))
            
        # Alignment
        pos = options.get('logoPosition', 'right')
        if pos == 'center':
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        elif pos == 'left':
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        else:
            paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT

    if options.get('footerText') or options.get('includePageNumbers'):
        footer = section.footer
        paragraph = footer.paragraphs[0]
        paragraph.clear()
        
        if options.get('footerText'):
            paragraph.add_run(options.get('footerText'))
            
        if options.get('includePageNumbers'):
            if options.get('footerText'):
                paragraph.add_run(" | ")
            paragraph.add_run("Page ")
            # Adding actual dynamic page fields in python-docx is tricky (requires XML)
            # For MVP we just add text "Page X" placeholder or simplistic approach
            # Using XML for field code:
            from docx.oxml import OxmlElement, ns
            def create_element(name):
                return OxmlElement(name)
            def create_attribute(element, name, value):
                element.set(ns.qn(name), value)
            def add_page_number(paragraph):
                run = paragraph.add_run()
                fldChar1 = create_element('w:fldChar')
                create_attribute(fldChar1, 'w:fldCharType', 'begin')
                instrText = create_element('w:instrText')
                create_attribute(instrText, 'xml:space', 'preserve')
                instrText.text = "PAGE"
                fldChar2 = create_element('w:fldChar')
                create_attribute(fldChar2, 'w:fldCharType', 'separate')
                fldChar3 = create_element('w:t')
                fldChar3.text = "2"
                fldChar4 = create_element('w:fldChar')
                create_attribute(fldChar4, 'w:fldCharType', 'end')
                r_element = run._r
                r_element.append(fldChar1)
                r_element.append(instrText)
                r_element.append(fldChar2)
                r_element.append(fldChar3)
                r_element.append(fldChar4)

            add_page_number(paragraph)
            
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # 2. Apply Structure-Based Formatting
    structure_map = structure.get('structure_map', [])
    # Verify stricture_map is a list, if it's a dict check for 'elements' or similar, 
    # but based on prompt it should be a list or we need to handle it.
    # Let's assume structure_map might be the list itself or inside a key.
    
    elements = []
    if isinstance(structure_map, list):
        elements = structure_map
    elif isinstance(structure_map, dict):
        elements = structure_map.get('elements', [])
    
    # Create a line-based map for faster lookup if needed, 
    # but since paragraphs are indexed, we can just iterate.
    # NOTE: AI line numbers might be 1-based or 0-based. Python-docx is 0-based.
    # We should assume 0-based or try to match text. 
    # To be safe, we might mostly rely on index if the text matches roughly.
    
    for item in elements:
        try:
            line_idx = item.get('line_index') # Assuming 'line_index' is provided by AI
            if line_idx is None:
                 # Fallback: try to find by text if index missing (risky for duplicates)
                 continue
            
            if line_idx >= len(doc.paragraphs):
                continue
                
            para = doc.paragraphs[line_idx]
            
            # Verify text matches to avoid formatting wrong line due to drift
            # (Simple check: first few chars)
            if item.get('text') and not para.text.strip().startswith(item['text'][:10].strip()):
                 # Warn but maybe proceed or skip? Let's skip to be safe against content loss/mismatch
                 # print(f"Warning: Text mismatch at line {line_idx}", file=sys.stderr)
                 continue

            item_type = item.get('type')
            
            if item_type == 'header':
                level = item.get('level', 1)
                # docx headings are 1-9
                if 1 <= level <= 9:
                    para.style = f'Heading {level}'
                else:
                    para.style = 'Heading 1'
                
                # Apply alignment if specified or default to Center for headers as per PRD desire?
                # PRD mentions "para.alignment = WD_ALIGN_PARAGRAPH.CENTER" in example
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER

            elif item_type == 'question':
                # Bold the question number and text
                # We often need to reset runs to format cleanly or apply to all runs
                # But we must preserve text.
                # Simplest way: set style to a "List Number" or bold the whole paragraph
                # or just bold the existing runs.
                for run in para.runs:
                    run.bold = True
                    run.font.size = Pt(12)
            
            elif item_type == 'list_item':
                 # Apply list style
                 # style names: 'List Paragraph', 'List Bullet', 'List Number'
                 list_type = item.get('list_type', 'bullet')
                 if list_type == 'numbered':
                     para.style = 'List Number'
                 else:
                     para.style = 'List Bullet'
            
            # Add more types as needed (e.g. 'code', 'quote')

        except Exception as ex:
            print(f"Error formatting item {item}: {ex}", file=sys.stderr)
            # Continue to next item -> fault tolerance

    # 3. Apply Global Styles if no specific structure found or as fallback
    # (Optional: set normal font for non-header paragraphs)
    normal_style = doc.styles['Normal']
    normal_font = normal_style.font
    normal_font.name = 'Arial'
    normal_font.size = Pt(11)

def main():
    parser = argparse.ArgumentParser(description='Format Document')
    parser.add_argument('--input', required=True, help='Input file path')
    parser.add_argument('--output', required=True, help='Output file path')
    parser.add_argument('--options', required=True, help='JSON options')
    parser.add_argument('--structure', required=True, help='JSON structure map')
    
    args = parser.parse_args()
    
    try:
        options = json.loads(args.options)
        structure = json.loads(args.structure)
        
        doc = Document(args.input)
        
        apply_formatting(doc, options, structure)
        
        doc.save(args.output)
        print("Formatting successful")
        
    except Exception as e:
        print(f"Error: {str(e)}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
