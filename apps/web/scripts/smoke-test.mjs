const base = process.env.BASE_URL || 'http://localhost:3000';
const text = 'বাংলাদেশের শিক্ষা ব্যবস্থায় প্রযুক্তির ব্যবহার দিন দিন বৃদ্ধি পাচ্ছে। আধুনিক শিক্ষায় ডিজিটাল প্ল্যাটফর্ম, অনলাইন ক্লাস এবং কৃত্রিম বুদ্ধিমত্তাভিত্তিক সহায়ক টুল গুরুত্বপূর্ণ ভূমিকা পালন করছে। শিক্ষার্থীরা এখন সহজেই বিভিন্ন বিষয় সম্পর্কে তথ্য সংগ্রহ করতে পারে এবং নিজেদের জ্ঞানকে সমৃদ্ধ করতে পারে। তবে প্রযুক্তির সঠিক ব্যবহার নিশ্চিত করা অত্যন্ত জরুরি, কারণ এর অপব্যবহার শিক্ষার্থীদের সৃজনশীলতা ও নৈতিকতার ওপর নেতিবাচক প্রভাব ফেলতে পারে।';
const res = await fetch(`${base}/api/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
const json = await res.json();
console.log(JSON.stringify(json, null, 2));
process.exit(res.ok ? 0 : 1);
