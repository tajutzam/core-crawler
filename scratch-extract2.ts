import { chromium } from 'playwright';
import fs from 'fs';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    
    const page = await context.newPage();
    
    console.log('Navigating to post page...');
    await page.goto('https://www.instagram.com/p/DYRmPFNBdqT/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    
    const data = await page.evaluate(() => {
        const scripts = document.querySelectorAll('script');
        let out = [];
        for (const s of scripts) {
            if (s.textContent && s.textContent.length > 500) {
                out.push(s.textContent);
            }
        }
        return out;
    });

    fs.writeFileSync('all-scripts.json', JSON.stringify(data, null, 2));
    console.log('Saved all-scripts.json');
    await browser.close();
}

run();
