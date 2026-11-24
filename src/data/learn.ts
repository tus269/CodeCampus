import { LearnTrackDetail, TrackItem } from '../types'

export const tracks: TrackItem[] = [
  [
    { vi: 'Nhập môn Lập trình', en: 'Programming Fundamentals' },
    { vi: 'Làm chủ biến, cấu trúc rẽ nhánh, vòng lặp và hàm.', en: 'Build confidence with variables, control flow, and functions.' },
    { vi: '8 bài học', en: '8 lessons' },
    75,
  ],
  [
    { vi: 'Mảng & Chuỗi ký tự', en: 'Arrays & Strings' },
    { vi: 'Nắm vững nền tảng cốt lõi của các thuật toán hàng ngày.', en: 'Master the building blocks behind everyday algorithms.' },
    { vi: '12 bài tập', en: '12 problems' },
    42,
  ],
  [
    { vi: 'Sắp xếp & Tìm kiếm', en: 'Sorting & Searching' },
    { vi: 'Tổ chức dữ liệu và truy vấn kết quả hiệu quả trong O(log n).', en: 'Learn to organize data and find answers efficiently.' },
    { vi: '10 bài tập', en: '10 problems' },
    20,
  ],
  [
    { vi: 'Ngăn xếp & Hàng đợi', en: 'Stacks & Queues' },
    { vi: 'Mô hình hóa lịch sử thao tác, lập lịch và cấu trúc lồng nhau.', en: 'Model histories, scheduling, and nested structures.' },
    { vi: '9 bài tập', en: '9 problems' },
    0,
  ],
  [
    { vi: 'Cây & Đồ thị', en: 'Trees & Graphs' },
    { vi: 'Duyệt dữ liệu phân cấp và mạng lưới liên kết bằng BFS/DFS.', en: 'Navigate connected data with confidence.' },
    { vi: '15 bài tập', en: '15 problems' },
    0,
  ],
  [
    { vi: 'Quy hoạch động', en: 'Dynamic Programming' },
    { vi: 'Chia bài toán phức tạp thành các bài toán con chồng lấp tối ưu.', en: 'Turn complex problems into smaller solved states.' },
    { vi: '12 bài tập', en: '12 problems' },
    0,
  ],
]

export const learnTracks: LearnTrackDetail[] = [
  {
    slug: 'programming-fundamentals',
    title: { vi: 'Nhập môn Lập trình', en: 'Programming Fundamentals' },
    regionName: { vi: 'Vùng đất 01 · Thung lũng Khởi đầu', en: 'Region 01 · Beginner Valley' },
    artType: 'valley',
    difficulty: 'Easy',
    description: {
      vi: 'Bước vào Thung lũng Khởi đầu. Làm chủ biến, câu lệnh điều kiện, vòng lặp và hàm thông qua chuỗi bài học tương tác trực quan.',
      en: 'Step into Beginner Valley. Master variables, conditionals, loops, and functions through interactive CodeCampus quests and hands-on coding exercises.',
    },
    totalXp: 320,
    chapters: [
      {
        id: 'ch-1',
        title: { vi: 'Chương 1: Lò Rèn Cú Pháp', en: 'Chapter 1: The Syntax Forge' },
        subtitle: {
          vi: 'Biến, kiểu dữ liệu và kết quả đầu ra đầu tiên của bạn',
          en: 'Variables, data types, and your first arena output',
        },
        lessons: [
          {
            id: 'pf-1',
            title: { vi: '01. Xin chào Thung lũng Thuật toán', en: '01. Hello, Codebound Valley' },
            type: 'Lesson',
            xp: 30,
            duration: { vi: '5 phút', en: '5 min' },
            completed: true,
            problemSlug: 'hello-world',
            concept: {
              vi: 'Mọi hành trình lập trình đều bắt đầu từ câu lệnh đầu tiên. Một hàm (function) nhận tham số đầu vào, xử lý logic bên trong và trả về (return) kết quả cho lời gọi hàm.',
              en: 'Every warrior starts by invoking their first command. Functions take inputs (parameters), process logic, and return an output value back to the caller.',
            },
            codeSample: `def greet_arena(hero_name="Alex"):\n    return f"Hello, CodeCampus! Welcome {hero_name}."\n\nprint(greet_arena())`,
            challengePrompt: {
              vi: 'Hãy trả về chính xác chuỗi lời chào "Hello, CodeCampus!" từ hàm của bạn để mở cánh cổng Thung lũng.',
              en: 'Return the official greeting string "Hello, CodeCampus!" from your function to unlock the Valley Gate.',
            },
          },
          {
            id: 'pf-2',
            title: { vi: '02. Biến & Trạng thái Bộ nhớ', en: '02. Variables & Mana Crystals' },
            type: 'Practice',
            xp: 45,
            duration: { vi: '8 phút', en: '8 min' },
            completed: true,
            problemSlug: 'hello-world',
            concept: {
              vi: 'Biến lưu trữ trạng thái trong bộ nhớ — chẳng hạn như điểm năng lượng (số nguyên), tên kỹ năng (chuỗi ký tự) hoặc trạng thái kích hoạt (boolean).',
              en: 'Variables store state in memory—like health points (integers), spell names (strings), and shield status (booleans).',
            },
            codeSample: `hero_hp = 100\nmana_cost = 25\nremaining_hp = hero_hp - mana_cost`,
            challengePrompt: {
              vi: 'Theo dõi chỉ số năng lượng và tính toán kết quả bằng các phép toán số học O(1) chuẩn xác.',
              en: 'Track player stamina and compute net damage using clean O(1) arithmetic operations.',
            },
          },
          {
            id: 'pf-3',
            title: { vi: '03. Thử thách Boss: Hộ vệ Thung lũng', en: '03. Boss Trial: Valley Guardian' },
            type: 'Boss',
            xp: 80,
            duration: { vi: '12 phút', en: '12 min' },
            completed: false,
            problemSlug: 'two-sum',
            concept: {
              vi: 'Kết hợp vòng lặp và câu lệnh điều kiện để tìm hai phần tử trong mảng có tổng đúng bằng ngưỡng mục tiêu (target).',
              en: 'Combine loops and conditionals to pair two runestones whose combined power equals the target threshold.',
            },
            codeSample: `for i in range(len(nums)):\n    complement = target - nums[i]\n    # Check if complement exists`,
            challengePrompt: {
              vi: 'Vượt qua Hộ vệ Thung lũng bằng cách giải bài toán Two Sum trong thời gian O(n) với Bảng băm.',
              en: 'Defeat the Valley Guardian by solving Two Sum in O(n) time using a Hash Map.',
            },
          },
        ],
      },
    ],
  },
  {
    slug: 'arrays-&-strings',
    title: { vi: 'Mảng & Chuỗi ký tự', en: 'Arrays & Strings' },
    regionName: { vi: 'Vùng đất 02 · Bờ biển Mảng', en: 'Region 02 · Array Coast' },
    artType: 'coast',
    difficulty: 'Easy',
    description: {
      vi: 'Khám phá Bờ biển Mảng. Làm chủ vùng nhớ liên tiếp, kỹ thuật Hai con trỏ (Two Pointers), Cửa sổ trượt (Sliding Window) và Bảng băm.',
      en: 'Sail across Array Coast. Conquer contiguous memory blocks, Two-Pointer maneuvers, Sliding Windows, and Hash Map lookups.',
    },
    totalXp: 480,
    chapters: [
      {
        id: 'ch-arr-1',
        title: { vi: 'Chương 1: Bộ nhớ Liên tiếp & Bảng băm', en: 'Chapter 1: Contiguous Memory & Hash Maps' },
        subtitle: {
          vi: 'Duyệt chỉ số mảng và tra cứu phần bù trong O(1)',
          en: 'Index traversal and O(1) complement lookups',
        },
        lessons: [
          {
            id: 'as-1',
            title: { vi: '01. Tra cứu phần bù với Bảng băm (Two Sum)', en: '01. Hash Map Complement Strike (Two Sum)' },
            type: 'Lesson',
            xp: 50,
            duration: { vi: '10 phút', en: '10 min' },
            completed: true,
            problemSlug: 'two-sum',
            concept: {
              vi: 'Thay vì quét mảng hai lần bằng vòng lặp lồng nhau O(n²), hãy lưu các phần tử đã đi qua vào Bảng băm (Hash Map) để tra cứu phần bù ngay tức thì với O(1).',
              en: 'Instead of scanning an array twice with nested loops O(n²), store seen elements in a Hash Map for instant O(1) lookup.',
            },
            codeSample: `seen = {}\nfor i, num in enumerate(nums):\n    if target - num in seen:\n        return [seen[target - num], i]\n    seen[num] = i`,
            challengePrompt: {
              vi: 'Tìm cặp chỉ số có tổng phần tử bằng target chỉ với một lần duyệt mảng.',
              en: 'Find two indices whose elements sum to target in a single pass.',
            },
          },
          {
            id: 'as-2',
            title: { vi: '02. Hai con trỏ & Trộn mảng sắp xếp', en: '02. Two Pointers & Sorted Merging' },
            type: 'Practice',
            xp: 65,
            duration: { vi: '15 phút', en: '15 min' },
            completed: false,
            problemSlug: 'merge-sorted-arrays',
            concept: {
              vi: 'Hai con trỏ di chuyển đồng bộ trên hai mảng đã sắp xếp giúp bạn trộn hoặc đối chiếu phần tử trong thời gian tuyến tính O(n + m) mà không cần sắp xếp lại.',
              en: 'Two pointers moving in sync let you merge or compare sorted sequences in linear O(n + m) time without extra sorting.',
            },
            codeSample: `i, j = 0, 0\nwhile i < len(a) and j < len(b):\n    # Compare a[i] and b[j]`,
            challengePrompt: {
              vi: 'Trộn hai mảng đã sắp xếp thành một dãy sắp xếp tăng dần hoàn chỉnh.',
              en: 'Merge two sorted arrays into a single sorted sequence.',
            },
          },
          {
            id: 'as-3',
            title: { vi: '03. Thử thách Boss: Thủy quái Cửa sổ trượt', en: '03. Boss Trial: Sliding Window Leviathan' },
            type: 'Boss',
            xp: 110,
            duration: { vi: '20 phút', en: '20 min' },
            completed: false,
            problemSlug: 'longest-substring',
            concept: {
              vi: 'Mở rộng con trỏ phải để kéo dài cửa sổ chuỗi con và thu hẹp con trỏ trái bất cứ khi nào phát hiện ký tự bị lặp lại.',
              en: 'Expand the right pointer to grow your window and contract the left pointer whenever a duplicate character appears.',
            },
            codeSample: `char_index = {}\nleft = max_len = 0\nfor right, ch in enumerate(s):\n    if ch in char_index and char_index[ch] >= left:\n        left = char_index[ch] + 1\n    char_index[ch] = right\n    max_len = max(max_len, right - left + 1)`,
            challengePrompt: {
              vi: 'Tìm độ dài của chuỗi con liên tiếp dài nhất không chứa ký tự lặp lại.',
              en: 'Find the length of the longest substring without repeating characters.',
            },
          },
        ],
      },
    ],
  },
  {
    slug: 'sorting-&-searching',
    title: { vi: 'Sắp xếp & Tìm kiếm', en: 'Sorting & Searching' },
    regionName: { vi: 'Vùng đất 04 · Đỉnh núi Thuật toán', en: 'Region 04 · Algorithm Peaks' },
    artType: 'peaks',
    difficulty: 'Medium',
    description: {
      vi: 'Chinh phục Đỉnh núi Thuật toán. Chia đôi không gian tìm kiếm với Tìm kiếm nhị phân (Binary Search) và làm chủ kỹ thuật quét khoảng đoạn.',
      en: 'Scale Algorithm Peaks. Cut search spaces in half with Binary Search and master interval merging.',
    },
    totalXp: 540,
    chapters: [
      {
        id: 'ch-sort-1',
        title: { vi: 'Chương 1: Độ chính xác Logarit', en: 'Chapter 1: Logarithmic Precision' },
        subtitle: {
          vi: 'Tìm kiếm nhị phân & Gộp các khoảng chồng lấp',
          en: 'Binary Search & Interval Sweep',
        },
        lessons: [
          {
            id: 'ss-1',
            title: { vi: '01. Tìm kiếm nhị phân & Chia để trị', en: '01. Binary Search Divide & Conquer' },
            type: 'Lesson',
            xp: 55,
            duration: { vi: '10 phút', en: '10 min' },
            completed: true,
            problemSlug: 'binary-search',
            concept: {
              vi: 'Khi mảng đã được sắp xếp, việc so sánh với phần tử chính giữa giúp loại bỏ một nửa không gian tìm kiếm ở mỗi bước: đạt độ phức tạp O(log n).',
              en: 'When an array is sorted, compare the middle element to eliminate half of the remaining search space every step: O(log n).',
            },
            codeSample: `lo, hi = 0, len(nums) - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if nums[mid] == target: return mid\n    elif nums[mid] < target: lo = mid + 1\n    else: hi = mid - 1`,
            challengePrompt: {
              vi: 'Tìm vị trí của phần tử target trong mảng đã sắp xếp với thời gian O(log n).',
              en: 'Locate target in a sorted array in O(log n) time.',
            },
          },
          {
            id: 'ss-2',
            title: { vi: '02. Quét và gộp các khoảng chồng lấp', en: '02. Overlapping Intervals Sweep' },
            type: 'Practice',
            xp: 90,
            duration: { vi: '18 phút', en: '18 min' },
            completed: false,
            problemSlug: 'merge-intervals',
            concept: {
              vi: 'Sắp xếp các khoảng theo điểm bắt đầu tăng dần, sau đó gộp liên tiếp bất kỳ khoảng nào có điểm đầu ≤ điểm cuối của khoảng liền trước.',
              en: 'Sort intervals by start time, then greedily merge any interval whose start is ≤ the previous interval’s end.',
            },
            codeSample: `intervals.sort(key=lambda x: x[0])\nmerged = [intervals[0]]\nfor start, end in intervals[1:]:\n    if start <= merged[-1][1]:\n        merged[-1][1] = max(merged[-1][1], end)\n    else:\n        merged.append([start, end])`,
            challengePrompt: {
              vi: 'Gộp tất cả các khoảng giao nhau và trả về danh sách các khoảng rời nhau.',
              en: 'Merge all overlapping intervals and return non-overlapping bounds.',
            },
          },
          {
            id: 'ss-3',
            title: { vi: '03. Thử thách Boss: Phân hoạch Hai mảng', en: '03. Boss Trial: Twin Array Partition' },
            type: 'Boss',
            xp: 180,
            duration: { vi: '25 phút', en: '25 min' },
            completed: false,
            problemSlug: 'median-sorted-arrays',
            concept: {
              vi: 'Thực hiện tìm kiếm nhị phân vách ngăn trên mảng ngắn hơn sao cho nửa bên trái và nửa bên phải của hai mảng cân bằng số lượng và thứ tự.',
              en: 'Binary search the partition point on the smaller array so left and right halves are balanced.',
            },
            codeSample: `# Binary search partition in O(log(min(m, n)))`,
            challengePrompt: {
              vi: 'Tìm trung vị của hai mảng đã sắp xếp với độ phức tạp O(log(m+n)).',
              en: 'Find the median of two sorted arrays in O(log(m+n)) time.',
            },
          },
        ],
      },
    ],
  },
  {
    slug: 'stacks-&-queues',
    title: { vi: 'Ngăn xếp & Hàng đợi', en: 'Stacks & Queues' },
    regionName: { vi: 'Vùng đất 03 · Rừng Cấu trúc', en: 'Region 03 · Structure Grove' },
    artType: 'stacks',
    difficulty: 'Medium',
    description: {
      vi: 'Điều khiển tháp LIFO, đường ống FIFO, Danh sách liên kết và kiến trúc bộ nhớ đệm LRU Cache O(1).',
      en: 'Command LIFO towers, FIFO pipelines, Linked Lists, and O(1) LRU Cache architectures.',
    },
    totalXp: 460,
    chapters: [
      {
        id: 'ch-sq-1',
        title: { vi: 'Chương 1: Tháp LIFO & Chuỗi Con trỏ', en: 'Chapter 1: LIFO Towers & Pointer Chains' },
        subtitle: {
          vi: 'Kiểm tra dấu ngoặc bằng Stack, Danh sách liên kết và LRU Cache',
          en: 'Stack validation, Linked Lists, and Cache eviction',
        },
        lessons: [
          {
            id: 'sq-1',
            title: { vi: '01. Cân bằng Dấu ngoặc (Valid Parentheses)', en: '01. Balanced Runes (Valid Parentheses)' },
            type: 'Lesson',
            xp: 45,
            duration: { vi: '10 phút', en: '10 min' },
            completed: false,
            problemSlug: 'valid-parentheses',
            concept: {
              vi: 'Ngăn xếp (Stack — Vào sau, Ra trước) mô phỏng tự nhiên các cấu trúc ngoặc lồng nhau: đẩy ngoặc mở vào đỉnh và lấy ra đối chiếu khi gặp ngoặc đóng.',
              en: 'A Stack (Last-In, First-Out) naturally models nested brackets: push opening symbols and pop when matching a closing symbol.',
            },
            codeSample: `stack = []\npairs = {')': '(', ']': '[', '}': '{'}\nfor ch in s:\n    if ch in pairs:\n        if not stack or stack.pop() != pairs[ch]: return False\n    else:\n        stack.append(ch)\nreturn not stack`,
            challengePrompt: {
              vi: 'Kiểm tra xem chuỗi ngoặc đầu vào có đóng mở đúng thứ tự hay không.',
              en: 'Validate whether a bracket string is properly nested.',
            },
          },
          {
            id: 'sq-2',
            title: { vi: '02. Đảo chiều Con trỏ (Reverse Linked List)', en: '02. Pointer Reversal (Reverse Linked List)' },
            type: 'Practice',
            xp: 55,
            duration: { vi: '12 phút', en: '12 min' },
            completed: false,
            problemSlug: 'reverse-linked-list',
            concept: {
              vi: 'Duy trì hai con trỏ prev và curr để đảo ngược liên kết next tại chỗ trong thời gian O(n) và bộ nhớ phụ O(1).',
              en: 'Maintain prev and curr pointers to reverse next links in-place in O(n) time and O(1) extra space.',
            },
            codeSample: `prev, curr = None, head\nwhile curr:\n    nxt = curr.next\n    curr.next = prev\n    prev, curr = curr, nxt\nreturn prev`,
            challengePrompt: {
              vi: 'Đảo ngược một danh sách liên kết đơn tại chỗ.',
              en: 'Reverse a singly linked list in-place.',
            },
          },
          {
            id: 'sq-3',
            title: { vi: '03. Thử thách Boss: Kho lưu trữ LRU Cache', en: '03. Boss Trial: The LRU Vault' },
            type: 'Boss',
            xp: 120,
            duration: { vi: '22 phút', en: '22 min' },
            completed: false,
            problemSlug: 'lru-cache',
            concept: {
              vi: 'Kết hợp Bảng băm (Hash Map) với Danh sách liên kết đôi (Doubly Linked List) để hỗ trợ cả tra cứu khóa O(1) và cập nhật thứ tự truy cập O(1).',
              en: 'Combine a Hash Map with a Doubly Linked List to support both O(1) key lookup and O(1) recency updates.',
            },
            codeSample: `# Doubly Linked List + Hash Map = O(1) get & put`,
            challengePrompt: {
              vi: 'Thiết kế và cài đặt bộ nhớ đệm LRU Cache với mọi thao tác đạt O(1).',
              en: 'Design and implement an LRU Cache with O(1) operations.',
            },
          },
        ],
      },
    ],
  },
  {
    slug: 'trees-&-graphs',
    title: { vi: 'Cây & Đồ thị', en: 'Trees & Graphs' },
    regionName: { vi: 'Vùng đất 05 · Rừng Đỉnh Liên kết', en: 'Region 03 · Canopy of Nodes' },
    artType: 'grove',
    difficulty: 'Medium',
    description: {
      vi: 'Duyệt cấu trúc cây phân cấp và đồ thị liên kết bằng sóng duyệt chiều rộng (BFS) và chiều sâu (DFS).',
      en: 'Traverse hierarchical trees and interconnected graphs using BFS waves and DFS expeditions.',
    },
    totalXp: 620,
    chapters: [
      {
        id: 'ch-tg-1',
        title: { vi: 'Chương 1: Sóng BFS & Thám hiểm Quần đảo', en: 'Chapter 1: BFS Waves & Island Expeditions' },
        subtitle: {
          vi: 'Duyệt theo từng tầng, loang trên lưới và tìm đường đi ngắn nhất',
          en: 'Level-order traversal, flood fill, and shortest transformation paths',
        },
        lessons: [
          {
            id: 'tg-1',
            title: { vi: '01. Duyệt cây theo tầng (BFS)', en: '01. Level-Order Pulse (BFS)' },
            type: 'Lesson',
            xp: 85,
            duration: { vi: '15 phút', en: '15 min' },
            completed: false,
            problemSlug: 'level-order-traversal',
            concept: {
              vi: 'Sử dụng Hàng đợi (Queue) giúp bạn xử lý lần lượt toàn bộ các nút trên cùng một độ sâu từ trên xuống dưới.',
              en: 'A Queue processes tree nodes level by level from top to bottom.',
            },
            codeSample: `from collections import deque\nqueue = deque([root])\nwhile queue:\n    level_size = len(queue)\n    # Pop all nodes in current depth`,
            challengePrompt: {
              vi: 'Trả về danh sách giá trị các nút của cây nhị phân theo từng tầng từ trên xuống.',
              en: 'Return the level-order traversal of a binary tree’s node values.',
            },
          },
          {
            id: 'tg-2',
            title: { vi: '02. Thám hiểm Quần đảo (Number of Islands)', en: '02. Archipelago Scout (Number of Islands)' },
            type: 'Practice',
            xp: 100,
            duration: { vi: '18 phút', en: '18 min' },
            completed: false,
            problemSlug: 'number-of-islands',
            concept: {
              vi: 'Mỗi khi bắt gặp một ô đất "1" chưa thăm, hãy tăng biến đếm số đảo lên 1 và gọi DFS/BFS để đánh dấu toàn bộ các ô đất nối liền với nó.',
              en: 'Each time you discover unvisited land "1", increment your island count and run DFS/BFS to mark the entire connected island.',
            },
            codeSample: `def dfs(r, c):\n    if out_of_bounds or grid[r][c] != '1': return\n    grid[r][c] = '0'\n    for dr, dc in [(1,0),(-1,0),(0,1),(0,-1)]: dfs(r+dr, c+dc)`,
            challengePrompt: {
              vi: 'Đếm số lượng đảo liên thông trên lưới 2 chiều.',
              en: 'Count the number of connected islands in a 2D grid.',
            },
          },
          {
            id: 'tg-3',
            title: { vi: '03. Thử thách Boss: Cổng dịch chuyển Từ ngắn nhất', en: '03. Boss Trial: Shortest Word Portal' },
            type: 'Boss',
            xp: 170,
            duration: { vi: '25 phút', en: '25 min' },
            completed: false,
            problemSlug: 'word-ladder',
            concept: {
              vi: 'Mô hình hóa mỗi từ là một đỉnh đồ thị và phép biến đổi một chữ cái là một cạnh không trọng số, sau đó dùng BFS để tìm đường đi ngắn nhất.',
              en: 'Model words as graph vertices and single-letter edits as unweighted edges, then use BFS to find the shortest path.',
            },
            codeSample: `# Unweighted shortest path -> Breadth-First Search`,
            challengePrompt: {
              vi: 'Tìm độ dài chuỗi biến đổi ngắn nhất từ beginWord đến endWord.',
              en: 'Find the shortest transformation sequence from beginWord to endWord.',
            },
          },
        ],
      },
    ],
  },
  {
    slug: 'dynamic-programming',
    title: { vi: 'Quy hoạch động', en: 'Dynamic Programming' },
    regionName: { vi: 'Vùng đất 06 · Thành cổ Quy hoạch động', en: 'Region 05 · Dynamic Ruins' },
    artType: 'ruins',
    difficulty: 'Hard',
    description: {
      vi: 'Khai mở sức mạnh của Cấu trúc con tối ưu (Optimal Substructure) và Ghi nhớ trạng thái (Memoization) để chinh phục các bài toán tổ hợp lớn.',
      en: 'Unlock the ancient power of Optimal Substructure and Memoization to conquer exponential state spaces.',
    },
    totalXp: 700,
    chapters: [
      {
        id: 'ch-dp-1',
        title: { vi: 'Chương 1: Chuyển trạng thái & Công thức truy hồi', en: 'Chapter 1: State Transitions & Recurrence Runes' },
        subtitle: {
          vi: 'Tối ưu hóa Kadane và Quy hoạch động dưới lên (Bottom-Up)',
          en: 'Kadane’s optimization and Bottom-Up Tabulation',
        },
        lessons: [
          {
            id: 'dp-1',
            title: { vi: '01. Động lượng Kadane (Maximum Subarray)', en: '01. Kadane’s Momentum (Maximum Subarray)' },
            type: 'Lesson',
            xp: 80,
            duration: { vi: '12 phút', en: '12 min' },
            completed: false,
            problemSlug: 'maximum-subarray',
            concept: {
              vi: 'Tại mỗi vị trí i, bạn chỉ cần quyết định xem nên nối tiếp vào mảng con tốt nhất kết thúc tại i-1 hay bắt đầu một mảng con mới ngay tại nums[i].',
              en: 'At each index i, decide whether to extend the best subarray ending at i-1 or start fresh at nums[i].',
            },
            codeSample: `curr = best = nums[0]\nfor x in nums[1:]:\n    curr = max(x, curr + x)\n    best = max(best, curr)\nreturn best`,
            challengePrompt: {
              vi: 'Tìm mảng con liên tiếp có tổng lớn nhất trong thời gian O(n).',
              en: 'Find the contiguous subarray with the maximum sum in O(n) time.',
            },
          },
          {
            id: 'dp-2',
            title: { vi: '02. Thử thách Boss: Bài toán Đổi tiền (Coin Change)', en: '02. Boss Trial: The Alchemist’s Coin Change' },
            type: 'Boss',
            xp: 100,
            duration: { vi: '20 phút', en: '20 min' },
            completed: false,
            problemSlug: 'coin-change',
            concept: {
              vi: 'Xây dựng bảng quy hoạch dp[a] lưu số đồng xu ít nhất để tạo thành tổng a: dp[a] = min(dp[a], dp[a - coin] + 1).',
              en: 'Build a DP table where dp[a] stores the minimum coins needed to form amount a: dp[a] = min(dp[a], dp[a - coin] + 1).',
            },
            codeSample: `dp = [float('inf')] * (amount + 1)\ndp[0] = 0\nfor a in range(1, amount + 1):\n    for c in coins:\n        if a - c >= 0: dp[a] = min(dp[a], dp[a - c] + 1)`,
            challengePrompt: {
              vi: 'Tính số lượng đồng xu tối thiểu cần dùng để tạo thành số tiền mục tiêu.',
              en: 'Compute the fewest number of coins needed to make up the target amount.',
            },
          },
        ],
      },
    ],
  },
]
