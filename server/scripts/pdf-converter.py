#!/usr/bin/env python3
"""
PDF Converter Module
Converts DOCX files to PDF format for download
"""

import sys
import os
from docx2pdf import convert
import subprocess


def convert_to_pdf_docx2pdf(docx_path: str, pdf_path: str) -> bool:
    """
    Convert DOCX to PDF using docx2pdf library (Windows only)
    
    Args:
        docx_path: Path to input DOCX file
        pdf_path: Path to output PDF file
        
    Returns:
        True if conversion successful, False otherwise
    """
    try:
        convert(docx_path, pdf_path)
        return True
    except Exception as e:
        print(f"docx2pdf conversion failed: {e}", file=sys.stderr)
        return False


def convert_to_pdf_libreoffice(docx_path: str, pdf_path: str) -> bool:
    """
    Convert DOCX to PDF using LibreOffice (cross-platform)
    
    Args:
        docx_path: Path to input DOCX file
        pdf_path: Path to output PDF file
        
    Returns:
        True if conversion successful, False otherwise
    """
    try:
        # Get output directory
        output_dir = os.path.dirname(pdf_path)
        
        # Run LibreOffice in headless mode
        result = subprocess.run([
            'soffice',
            '--headless',
            '--convert-to', 'pdf',
            '--outdir', output_dir,
            docx_path
        ], capture_output=True, text=True, timeout=30)
        
        if result.returncode == 0:
            # LibreOffice creates PDF with same name as input
            docx_filename = os.path.basename(docx_path)
            auto_pdf_path = os.path.join(
                output_dir, 
                os.path.splitext(docx_filename)[0] + '.pdf'
            )
            
            # Rename if needed
            if auto_pdf_path != pdf_path and os.path.exists(auto_pdf_path):
                os.rename(auto_pdf_path, pdf_path)
            
            return True
        else:
            print(f"LibreOffice conversion failed: {result.stderr}", file=sys.stderr)
            return False
            
    except FileNotFoundError:
        print("LibreOffice not found. Install with: apt-get install libreoffice", file=sys.stderr)
        return False
    except subprocess.TimeoutExpired:
        print("LibreOffice conversion timed out", file=sys.stderr)
        return False
    except Exception as e:
        print(f"LibreOffice conversion error: {e}", file=sys.stderr)
        return False


def convert_docx_to_pdf(docx_path: str, pdf_path: str) -> bool:
    """
    Convert DOCX to PDF using available method
    Tries docx2pdf first (Windows), falls back to LibreOffice
    
    Args:
        docx_path: Path to input DOCX file
        pdf_path: Path to output PDF file
        
    Returns:
        True if conversion successful, False otherwise
    """
    # Validate input file
    if not os.path.exists(docx_path):
        print(f"Input file not found: {docx_path}", file=sys.stderr)
        return False
    
    # Try docx2pdf first (Windows only)
    if sys.platform == 'win32':
        if convert_to_pdf_docx2pdf(docx_path, pdf_path):
            print(f"PDF created successfully: {pdf_path}")
            return True
    
    # Fall back to LibreOffice (cross-platform)
    if convert_to_pdf_libreoffice(docx_path, pdf_path):
        print(f"PDF created successfully: {pdf_path}")
        return True
    
    print("All PDF conversion methods failed", file=sys.stderr)
    return False


def main():
    """Command-line interface for PDF conversion"""
    if len(sys.argv) != 3:
        print("Usage: pdf-converter.py <input.docx> <output.pdf>")
        sys.exit(1)
    
    docx_path = sys.argv[1]
    pdf_path = sys.argv[2]
    
    success = convert_docx_to_pdf(docx_path, pdf_path)
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
