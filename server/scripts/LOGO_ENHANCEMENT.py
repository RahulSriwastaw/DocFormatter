# Enhanced Logo Logic - Replace lines 16-36 in formatter.py

    if options.get('headerText') or options.get('logoLocalPath'):
        # Get logo settings
        logo_size = options.get('logoSize', 1.0)  # Default 1 inch
        logo_opacity = options.get('logoOpacity', 100)  # Default 100% (fully opaque)
        logo_first_page_only = options.get('logoFirstPageOnly', False)
        
        # Apply logo to all sections or just first
        sections_to_modify = [section] if logo_first_page_only else doc.sections
        
        for idx, sec in enumerate(sections_to_modify):
            header = sec.header
            paragraph = header.paragraphs[0]
            paragraph.clear()  # Clear existing
            
            if options.get('logoLocalPath'):
                run = paragraph.add_run()
                # Add logo with custom size
                run.add_picture(options.get('logoLocalPath'), width=Inches(logo_size))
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

# Note: Opacity implementation in python-docx requires complex XML manipulation
# For now, logo_opacity parameter is accepted but not fully implemented
# Full implementation would require:
# from docx.oxml import parse_xml
# and adding alpha transparency to the image element
