import axios from 'axios';
import fs from 'fs';

async function run() {
    try {
        const session = JSON.parse(fs.readFileSync('instagram-session.json', 'utf8'));
        const cookies = session.cookies.map((c: any) => `${c.name}=${c.value}`).join('; ');

        console.log('Fetching post via GraphQL...');
        // b3055c01b4b222b8a47dc12b090e4e64 is the known hash for post info
        const res = await axios.get('https://www.instagram.com/graphql/query/?query_hash=b3055c01b4b222b8a47dc12b090e4e64&variables={"shortcode":"DYRmPFNBdqT"}', {
            headers: {
                'cookie': cookies,
                'x-ig-app-id': '936619743392459',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        fs.writeFileSync('graphql_post.json', JSON.stringify(res.data, null, 2));
        console.log('Saved graphql_post.json');
    } catch (e: any) {
        console.error(e.message);
        if (e.response) {
            console.error(e.response.data);
        }
    }
}

run();
