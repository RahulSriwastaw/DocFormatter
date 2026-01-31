#!/usr/bin/env python3
"""
Content Verification Module
Ensures 100% content preservation during document formatting
Compares original and formatted documents character-by-character
"""

import sys
import json
from docx import Document
from typing import Dict, Tuple, List


class ContentVerifier:
    """Verifies that document formatting preserves all original content"""
    
    def __init__(self, original_path: str, formatted_path: str):
        self.original_path = original_path
        self.formatted_path = formatted_path
        self.original_doc = Document(original_path)
        self.formatted_doc = Document(formatted_path)
    
    def extract_all_text(self, doc: Document) -> str:
        """Extract all text from document including paragraphs and tables"""
        text_parts = []
        
        # Extract paragraphphs
        for para in doc.paragraphs:
            text_parts.append(para.text)
        
        # Extract tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    text_parts.append(cell.text)
        
        return '\n'.join(text_parts)
    
    def normalize_text(self, text: str) -> str:
        """Normalize text for comparison (remove extra whitespace)"""
        # Replace multiple spaces with single space
        text = ' '.join(text.split())
        # Remove leading/trailing whitespace from each line
        lines = [line.strip() for line in text.split('\n')]
        return '\n'.join(line for line in lines if line)
    
    def verify_content_preservation(self) -> Tuple[bool, Dict]:
        """
        Verify that all content from original document is preserved in formatted document
        
        Returns:
            Tuple of (is_preserved, details_dict)
        """
        original_text = self.extract_all_text(self.original_doc)
        formatted_text = self.extract_all_text(self.formatted_doc)
        
        # Normalize for fair comparison
        original_normalized = self.normalize_text(original_text)
        formatted_normalized = self.normalize_text(formatted_text)
        
        # Word count comparison
        original_words = original_normalized.split()
        formatted_words = formatted_normalized.split()
        word_count_match = len(original_words) == len(formatted_words)
        
        # Character count comparison (excluding whitespace)
        original_chars = original_normalized.replace(' ', '').replace('\n', '')
        formatted_chars = formatted_normalized.replace(' ', '').replace('\n', '')
        char_count_match = len(original_chars) == len(formatted_chars)
        
        # Exact content match
        content_match = original_normalized == formatted_normalized
        
        # Table count comparison
        original_table_count = len(self.original_doc.tables)
        formatted_table_count = len(self.formatted_doc.tables)
        table_count_match = original_table_count == formatted_table_count
        
        # Generate detailed report
        details = {
            'original_word_count': len(original_words),
            'formatted_word_count': len(formatted_words),
            'word_count_match': word_count_match,
            'original_char_count': len(original_chars),
            'formatted_char_count': len(formatted_chars),
            'char_count_match': char_count_match,
            'content_match': content_match,
            'original_table_count': original_table_count,
            'formatted_table_count': formatted_table_count,
            'table_count_match': table_count_match,
        }
        
        # Overall verification
        is_preserved = word_count_match and char_count_match and content_match
        
        if not is_preserved:
            # Find differences for reporting
            details['differences'] = self.find_differences(
                original_normalized, 
                formatted_normalized
            )
        
        return is_preserved, details
    
    def find_differences(self, original: str, formatted: str) -> List[Dict]:
        """Find specific differences between original and formatted text"""
        differences = []
        
        original_lines = original.split('\n')
        formatted_lines = formatted.split('\n')
        
        max_lines = max(len(original_lines), len(formatted_lines))
        
        for i in range(max_lines):
            orig_line = original_lines[i] if i < len(original_lines) else ""
            fmt_line = formatted_lines[i] if i < len(formatted_lines) else ""
            
            if orig_line != fmt_line:
                differences.append({
                    'line_number': i + 1,
                    'original': orig_line[:100],  # First 100 chars
                    'formatted': fmt_line[:100],
                })
                
                # Limit to first 10 differences
                if len(differences) >= 10:
                    break
        
        return differences
    
    def generate_report(self) -> Dict:
        """Generate comprehensive verification report"""
        is_preserved, details = self.verify_content_preservation()
        
        report = {
            'verified': is_preserved,
            'status': 'PASSED' if is_preserved else 'FAILED',
            'details': details,
        }
        
        if not is_preserved:
            report['message'] = 'Content mismatch detected. Please review the formatted document.'
        else:
            report['message'] = 'Content preserved successfully. All checks passed.'
        
        return report


def main():
    """Command-line interface for content verification"""
    if len(sys.argv) != 3:
        print("Usage: content-verifier.py <original_path> <formatted_path>")
        sys.exit(1)
    
    original_path = sys.argv[1]
    formatted_path = sys.argv[2]
    
    try:
        verifier = ContentVerifier(original_path, formatted_path)
        report = verifier.generate_report()
        
        # Print JSON report
        print(json.dumps(report, indent=2))
        
        # Exit with error code if verification failed
        sys.exit(0 if report['verified'] else 1)
        
    except Exception as e:
        error_report = {
            'verified': False,
            'status': 'ERROR',
            'message': f'Verification error: {str(e)}',
            'details': {}
        }
        print(json.dumps(error_report, indent=2))
        sys.exit(1)


if __name__ == '__main__':
    main()
