const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'API_review.md');
const outputFile = path.join(__dirname, 'API_review.csv');

function parseMarkdownTable(lines) {
    if (!lines || lines.length < 2) return [];

    // Header row
    const headerLine = lines[0].trim();
    if (!headerLine.startsWith('|')) return [];

    const headers = headerLine.split('|').map(h => h.trim()).filter(h => h);

    const data = [];
    // Skip separator row (index 1)
    for (let i = 2; i < lines.length; i++) {
        let line = lines[i].trim();
        if (!line.startsWith('|')) continue;

        let cells = line.split('|').map(c => c.trim());
        // Remove empty first/last elements if they exist due to leading/trailing pipes
        if (line.startsWith('|')) cells.shift();
        if (line.endsWith('|')) cells.pop();

        const rowData = {};
        headers.forEach((header, index) => {
            rowData[header] = cells[index] || "";
        });
        data.push(rowData);
    }
    return data;
}

function main() {
    if (!fs.existsSync(inputFile)) {
        console.error(`Error: ${inputFile} not found.`);
        return;
    }

    const content = fs.readFileSync(inputFile, 'utf-8');
    const lines = content.split(/\r?\n/);

    const csvRows = [];
    let currentSection = "";
    let currentSubsection = "";

    let tableBuffer = [];
    let inTable = false;
    let textBuffer = [];

    function flushBuffers() {
        if (tableBuffer.length > 0) {
            const tableData = parseMarkdownTable(tableBuffer);
            tableData.forEach(row => {
                const itemName = row['フィールド名'] || row['ステータスコード'] || row['項目'] || "";
                const issue = row['理由'] || row['エラー名'] || row['問題点'] || "";
                const detail = row['対応例外'] || row['修正提案'] || "";
                
                let content = "";
                if (issue) content += issue;
                if (row['発生条件']) content += (content ? "\n" : "") + `発生条件: ${row['発生条件']}`;

                if (!itemName && !issue) {
                    const fullContent = Object.values(row).join(" | ");
                    csvRows.push([currentSection, currentSubsection, "テーブルデータ", fullContent, ""]);
                } else {
                    csvRows.push([currentSection, currentSubsection, itemName, content, detail]);
                }
            });
            tableBuffer = [];
            inTable = false;
        }

        if (textBuffer.length > 0) {
            const textContent = textBuffer.join("").trim();
            if (textContent && !textContent.startsWith('|') && textContent.length > 5) {
                 csvRows.push([currentSection, currentSubsection, "本文", textContent, ""]);
            }
            textBuffer = [];
        }
    }

    for (const line of lines) {
        const stripped = line.trim();

        if (stripped.startsWith('## ')) {
            flushBuffers();
            currentSection = stripped.replace('## ', '').trim();
            currentSubsection = "";
            continue;
        } else if (stripped.startsWith('### ')) {
            flushBuffers();
            currentSubsection = stripped.replace('### ', '').trim();
            continue;
        }

        if (stripped.startsWith('|')) {
            if (!inTable) {
                flushBuffers();
                inTable = true;
            }
            tableBuffer.push(line);
        } else {
            if (inTable) {
                flushBuffers();
            }
            if (stripped.startsWith('```')) continue;
            textBuffer.push(line);
        }
    }
    flushBuffers();

    // Write CSV
    const header = ['セクション', 'サブセクション', '項目', '内容', '備考/修正提案'];
    const csvContent = [
        header.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
        ...csvRows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Add BOM for Excel/Sheets compatibility
    fs.writeFileSync(outputFile, '\uFEFF' + csvContent, 'utf-8');
    console.log(`Successfully converted ${inputFile} to ${outputFile}`);
}

main();
