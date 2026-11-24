-- File: database/migrations/004_complete_problems_and_test_cases.sql
-- Completes all 65/65 frontend problems in SQLite with real sample + hidden test cases.

INSERT OR IGNORE INTO problems (
    id, _id, slug, title, description, input_description, output_description,
    samples, difficulty, tags, acceptance, xp
) VALUES
(5, 'OJ-005', 'reverse-linked-list', 'Reverse Linked List', 'Đảo ngược danh sách liên kết (biểu diễn dạng mảng giá trị) và trả về danh sách sau khi đảo.', 'head: int[]', 'int[]', '[{"input":"head = [1,2,3,4,5]","output":"[5,4,3,2,1]"}]', 'Easy', '["Linked List"]', 69, 50),
(9, 'OJ-009', 'level-order-traversal', 'Binary Tree Level Order Traversal', 'Duyệt cây nhị phân theo từng tầng (BFS) từ mảng biểu diễn level-order.', 'root: (int|null)[]', 'int[][]', '[{"input":"root = [3,9,20,null,null,15,7]","output":"[[3],[9,20],[15,7]]"}]', 'Medium', '["Trees","BFS"]', 67, 85),
(11, 'OJ-011', 'number-of-islands', 'Number of Islands', 'Đếm số lượng hòn đảo (vùng liên thông theo 4 hướng của ký tự "1") trong lưới nhị phân.', 'grid: string[][]', 'int', '[{"input":"grid = [[\"1\",\"1\",\"0\"],[\"0\",\"1\",\"0\"],[\"0\",\"0\",\"1\"]]","output":"2"}]', 'Medium', '["Graphs","DFS"]', 59, 100),
(13, 'OJ-013', 'lru-cache', 'LRU Cache', 'Mô phỏng bộ nhớ đệm LRU với dung lượng capacity và danh sách thao tác put/get, trả về mảng kết quả của các lệnh get.', 'capacity: int, ops: (string|int)[][]', 'int[]', '[{"input":"capacity = 2, ops = [[\"put\",1,1],[\"get\",1]]","output":"[1]"}]', 'Medium', '["Design","Hash Map"]', 42, 120),
(14, 'OJ-014', 'median-sorted-arrays', 'Median of Two Sorted Arrays', 'Tìm trung vị của hai mảng số nguyên đã sắp xếp tăng dần.', 'nums1: int[], nums2: int[]', 'number', '[{"input":"nums1 = [1,3], nums2 = [2]","output":"2.0"}]', 'Hard', '["Binary Search","Arrays"]', 38, 180),
(15, 'OJ-015', 'word-ladder', 'Word Ladder', 'Tìm độ dài đường biến đổi ngắn nhất từ beginWord tới endWord, mỗi bước đổi đúng 1 ký tự nằm trong wordList.', 'beginWord: string, endWord: string, wordList: string[]', 'int', '[{"input":"beginWord = \"hit\", endWord = \"cog\"","output":"5"}]', 'Hard', '["Graphs","BFS","Strings"]', 35, 170),
(16, 'OJ-016', 'invert-binary-tree', 'Invert Binary Tree', 'Đảo ngược đối xứng trái-phải mọi nút của cây nhị phân (mảng level-order).', 'root: (int|null)[]', '(int|null)[]', '[{"input":"root = [4,2,7,1,3,6,9]","output":"[4,7,2,9,6,3,1]"}]', 'Easy', '["Trees","DFS"]', 78, 40),
(19, 'OJ-019', 'symmetric-tree', 'Symmetric Tree', 'Kiểm tra cây nhị phân (mảng level-order) có đối xứng gương qua gốc hay không.', 'root: (int|null)[]', 'boolean', '[{"input":"root = [1,2,2,3,4,4,3]","output":"true"}]', 'Easy', '["Trees","BFS"]', 57, 45),
(20, 'OJ-020', 'linked-list-cycle', 'Linked List Cycle', 'Kiểm tra danh sách liên kết với chỉ số nối vòng pos (-1 nếu không có chu trình) có chứa chu trình hay không.', 'values: int[], pos: int', 'boolean', '[{"input":"values = [3,2,0,-4], pos = 1","output":"true"}]', 'Easy', '["Linked List","Two Pointers"]', 51, 45),
(21, 'OJ-021', 'maximum-depth-of-binary-tree', 'Maximum Depth of Binary Tree', 'Tính chiều sâu lớn nhất của cây nhị phân (mảng level-order).', 'root: (int|null)[]', 'int', '[{"input":"root = [3,9,20,null,null,15,7]","output":"3"}]', 'Easy', '["Trees","DFS"]', 75, 35),
(27, 'OJ-027', 'diameter-of-binary-tree', 'Diameter of Binary Tree', 'Tính đường kính (số cạnh dài nhất giữa hai nút bất kỳ) của cây nhị phân.', 'root: (int|null)[]', 'int', '[{"input":"root = [1,2,3,4,5]","output":"3"}]', 'Easy', '["Trees","DFS"]', 60, 45),
(31, 'OJ-031', 'add-two-numbers', 'Add Two Numbers', 'Cộng hai số nguyên không âm biểu diễn theo thứ tự chữ số ngược nhau.', 'l1: int[], l2: int[]', 'int[]', '[{"input":"l1 = [2,4,3], l2 = [5,6,4]","output":"[7,0,8]"}]', 'Medium', '["Linked List","Math"]', 44, 85),
(32, 'OJ-032', 'longest-palindromic-substring', 'Longest Palindromic Substring', 'Tìm chuỗi con đối xứng dài nhất trong chuỗi s.', 's: string', 'string', '[{"input":"s = \"cbbd\"","output":"\"bb\""}]', 'Medium', '["Strings","DP"]', 34, 95),
(34, 'OJ-034', 'three-sum', '3Sum', 'Tìm tất cả các bộ ba không trùng lặp trong mảng nums có tổng bằng 0.', 'nums: int[]', 'int[][]', '[{"input":"nums = [-1,0,1,2,-1,-4]","output":"[[-1,-1,2],[-1,0,1]]"}]', 'Medium', '["Arrays","Two Pointers"]', 35, 95),
(35, 'OJ-035', 'letter-combinations', 'Letter Combinations of a Phone Number', 'Liệt kê toàn bộ tổ hợp chữ cái tương ứng với chuỗi phím số điện thoại 2-9.', 'digits: string', 'string[]', '[{"input":"digits = \"23\"","output":"[\"ad\",\"ae\",\"af\",\"bd\",\"be\",\"bf\",\"cd\",\"ce\",\"cf\"]"}]', 'Medium', '["Backtracking","Strings"]', 60, 85),
(36, 'OJ-036', 'remove-nth-node', 'Remove Nth Node From End of List', 'Xóa phần tử thứ n tính từ cuối danh sách và trả về danh sách còn lại.', 'head: int[], n: int', 'int[]', '[{"input":"head = [1,2,3,4,5], n = 2","output":"[1,2,3,5]"}]', 'Medium', '["Linked List","Two Pointers"]', 46, 85),
(37, 'OJ-037', 'generate-parentheses', 'Generate Parentheses', 'Sinh toàn bộ chuỗi n cặp dấu ngoặc hợp lệ.', 'n: int', 'string[]', '[{"input":"n = 3","output":"[\"((()))\",\"(()())\",\"(())()\",\"()(())\",\"()()()\"]"}]', 'Medium', '["Backtracking","Strings"]', 75, 90),
(38, 'OJ-038', 'next-permutation', 'Next Permutation', 'Tìm hoán vị kế tiếp theo thứ tự từ điển (nếu lớn nhất thì quay về nhỏ nhất).', 'nums: int[]', 'int[]', '[{"input":"nums = [1,2,3]","output":"[1,3,2]"}]', 'Medium', '["Arrays","Two Pointers"]', 40, 100),
(39, 'OJ-039', 'search-rotated-sorted-array', 'Search in Rotated Sorted Array', 'Tìm vị trí của target trong mảng tăng dần bị xoay, trả về -1 nếu không có.', 'nums: int[], target: int', 'int', '[{"input":"nums = [4,5,6,7,0,1,2], target = 0","output":"4"}]', 'Medium', '["Binary Search","Arrays"]', 41, 95),
(40, 'OJ-040', 'combination-sum', 'Combination Sum', 'Tìm tất cả tổ hợp từ candidates (có thể lặp phần tử) có tổng bằng target.', 'candidates: int[], target: int', 'int[][]', '[{"input":"candidates = [2,3,6,7], target = 7","output":"[[2,2,3],[7]]"}]', 'Medium', '["Backtracking","Arrays"]', 72, 95),
(41, 'OJ-041', 'permutations', 'Permutations', 'Trả về tất cả các hoán vị có thể của mảng số nguyên phân biệt nums.', 'nums: int[]', 'int[][]', '[{"input":"nums = [1,2,3]","output":"[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]"}]', 'Medium', '["Backtracking"]', 79, 90),
(42, 'OJ-042', 'rotate-image', 'Rotate Image', 'Xoay ma trận vuông n x n theo chiều kim đồng hồ 90 độ.', 'matrix: int[][]', 'int[][]', '[{"input":"matrix = [[1,2,3],[4,5,6],[7,8,9]]","output":"[[7,4,1],[8,5,2],[9,6,3]]"}]', 'Medium', '["Matrix","Math"]', 75, 90),
(43, 'OJ-043', 'group-anagrams', 'Group Anagrams', 'Gom nhóm các chuỗi là đảo chữ (anagram) của nhau.', 'strs: string[]', 'string[][]', '[{"input":"strs = [\"eat\",\"tea\",\"tan\",\"ate\",\"nat\",\"bat\"]","output":"[[\"bat\"],[\"nat\",\"tan\"],[\"ate\",\"eat\",\"tea\"]]"}]', 'Medium', '["Hash Map","Strings"]', 69, 85),
(46, 'OJ-046', 'minimum-path-sum', 'Minimum Path Sum', 'Tìm tổng đường đi nhỏ nhất từ góc trên-trái đến dưới-phải khi chỉ đi xuống hoặc sang phải.', 'grid: int[][]', 'int', '[{"input":"grid = [[1,3,1],[1,5,1],[4,2,1]]","output":"7"}]', 'Medium', '["DP","Matrix"]', 64, 95),
(47, 'OJ-047', 'word-search', 'Word Search', 'Kiểm tra chuỗi word có thể tạo từ các ô kề nhau theo 4 hướng trên bảng ký tự board hay không.', 'board: string[][], word: string', 'boolean', '[{"input":"word = \"ABCCED\"","output":"true"}]', 'Medium', '["Backtracking","Matrix"]', 42, 100),
(48, 'OJ-048', 'validate-bst', 'Validate Binary Search Tree', 'Kiểm tra cây nhị phân (mảng level-order) có phải là Cây Tìm Kiếm Nhị Phân hợp lệ không.', 'root: (int|null)[]', 'boolean', '[{"input":"root = [2,1,3]","output":"true"}]', 'Medium', '["Trees","DFS"]', 33, 95),
(49, 'OJ-049', 'kth-largest-element', 'Kth Largest Element in an Array', 'Tìm phần tử lớn thứ k trong mảng số nguyên chưa sắp xếp.', 'nums: int[], k: int', 'int', '[{"input":"nums = [3,2,1,5,6,4], k = 2","output":"5"}]', 'Medium', '["Heap","Sorting"]', 67, 95),
(50, 'OJ-050', 'top-k-frequent-elements', 'Top K Frequent Elements', 'Trả về k phần tử xuất hiện nhiều nhất trong mảng.', 'nums: int[], k: int', 'int[]', '[{"input":"nums = [1,1,1,2,2,3], k = 2","output":"[1,2]"}]', 'Medium', '["Hash Map","Heap"]', 64, 90),
(51, 'OJ-051', 'course-schedule', 'Course Schedule', 'Kiểm tra có thể hoàn thành toàn bộ numCourses môn học với danh sách điều kiện tiên quyết prerequisites hay không.', 'numCourses: int, prerequisites: int[][]', 'boolean', '[{"input":"numCourses = 2, prerequisites = [[1,0]]","output":"true"}]', 'Medium', '["Graphs","BFS","DFS"]', 47, 105),
(54, 'OJ-054', 'number-of-provinces', 'Number of Provinces', 'Đếm số thành phần liên thông (tỉnh) từ ma trận kề isConnected.', 'isConnected: int[][]', 'int', '[{"input":"isConnected = [[1,1,0],[1,1,0],[0,0,1]]","output":"2"}]', 'Medium', '["Graphs","Union Find"]', 66, 95),
(55, 'OJ-055', 'decode-ways', 'Decode Ways', 'Đếm số cách giải mã chuỗi số thành chữ cái A(1)..Z(26).', 's: string', 'int', '[{"input":"s = \"226\"","output":"3"}]', 'Medium', '["DP","Strings"]', 35, 100),
(57, 'OJ-057', 'n-queens', 'N-Queens', 'Trả về tất cả các lời giải đặt n quân hậu trên bàn cờ n x n không ăn nhau.', 'n: int', 'string[][]', '[{"input":"n = 4","output":"[[\".Q..\",\"...Q\",\"Q...\",\"..Q.\"],[\"..Q.\",\"Q...\",\"...Q\",\".Q..\"]]"}]', 'Hard', '["Backtracking"]', 68, 190),
(58, 'OJ-058', 'merge-k-sorted-lists', 'Merge k Sorted Lists', 'Trộn k danh sách đã sắp xếp tăng dần thành một danh sách tăng dần duy nhất.', 'lists: int[][]', 'int[]', '[{"input":"lists = [[1,4,5],[1,3,4],[2,6]]","output":"[1,1,2,3,4,4,5,6]"}]', 'Hard', '["Heap","Linked List"]', 53, 175),
(61, 'OJ-061', 'longest-valid-parentheses', 'Longest Valid Parentheses', 'Tìm độ dài chuỗi con liên tiếp dài nhất gồm các cặp ngoặc hợp lệ.', 's: string', 'int', '[{"input":"s = \")()())\"","output":"4"}]', 'Hard', '["Stack","DP"]', 34, 195),
(62, 'OJ-062', 'regular-expression-matching', 'Regular Expression Matching', 'Kiểm tra khớp biểu thức chính quy hỗ trợ ký tự "." và "*".', 's: string, p: string', 'boolean', '[{"input":"s = \"aa\", p = \"a*\"","output":"true"}]', 'Hard', '["DP","Recursion"]', 28, 200),
(63, 'OJ-063', 'sliding-window-maximum', 'Sliding Window Maximum', 'Tìm giá trị lớn nhất trong mỗi cửa sổ trượt kích thước k trên mảng nums.', 'nums: int[], k: int', 'int[]', '[{"input":"nums = [1,3,-1,-3,5,3,6,7], k = 3","output":"[3,3,5,5,6,7]"}]', 'Hard', '["Monotonic Stack","Sliding Window"]', 47, 190),
(64, 'OJ-064', 'serialize-deserialize-binary-tree', 'Serialize and Deserialize Binary Tree', 'Mã hóa và giải mã lại cây nhị phân (mảng level-order) đảm bảo cấu trúc nguyên vẹn.', 'root: (int|null)[]', '(int|null)[]', '[{"input":"root = [1,2,3,null,null,4,5]","output":"[1,2,3,null,null,4,5]"}]', 'Hard', '["Trees","Design"]', 57, 185),
(65, 'OJ-065', 'largest-rectangle-in-histogram', 'Largest Rectangle in Histogram', 'Tìm diện tích hình chữ nhật lớn nhất trong biểu đồ cột heights.', 'heights: int[]', 'int', '[{"input":"heights = [2,1,5,6,2,3]","output":"10"}]', 'Hard', '["Stack","Monotonic Stack"]', 45, 195);

-- ==========================================================================
-- STRUCTURED TEST CASES FOR ALL 38 NEWLY COMPLETED PROBLEMS
-- ==========================================================================

-- #5 Reverse Linked List
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(5, 1, '[[1,2,3,4,5]]', '[5,4,3,2,1]', 1, 'exact', 'Sample 1'),
(5, 2, '[[1,2]]', '[2,1]', 1, 'exact', 'Sample 2'),
(5, 3, '[[]]', '[]', 0, 'exact', 'Empty list'),
(5, 4, '[[42]]', '[42]', 0, 'exact', 'Single element');

-- #9 Binary Tree Level Order Traversal
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(9, 1, '[[3,9,20,null,null,15,7]]', '[[3],[9,20],[15,7]]', 1, 'exact', 'Sample 1'),
(9, 2, '[[1]]', '[[1]]', 1, 'exact', 'Single node'),
(9, 3, '[[]]', '[]', 0, 'exact', 'Empty tree'),
(9, 4, '[[1,2,3,4,null,null,5]]', '[[1],[2,3],[4,5]]', 0, 'exact', 'Sparse tree');

-- #11 Number of Islands
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(11, 1, '[[["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]]', '1', 1, 'exact', 'Single island'),
(11, 2, '[[["1","1","0","0","0"],["1","1","0","0","0"],["0","0","1","0","0"],["0","0","0","1","1"]]]', '3', 1, 'exact', 'Three islands'),
(11, 3, '[[["0","0"],["0","0"]]]', '0', 0, 'exact', 'All water'),
(11, 4, '[[["1","0","1"],["0","1","0"],["1","0","1"]]]', '5', 0, 'exact', 'Diagonal islands');

-- #13 LRU Cache
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(13, 1, '[2,[["put",1,1],["put",2,2],["get",1],["put",3,3],["get",2],["put",4,4],["get",1],["get",3],["get",4]]]', '[1,-1,-1,3,4]', 1, 'exact', 'Standard LRU eviction'),
(13, 2, '[1,[["put",2,1],["get",2],["put",3,2],["get",2],["get",3]]]', '[1,-1,2]', 1, 'exact', 'Capacity 1'),
(13, 3, '[2,[["get",1],["put",1,10],["put",1,20],["get",1]]]', '[-1,20]', 0, 'exact', 'Overwrite existing key');

-- #14 Median of Two Sorted Arrays
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(14, 1, '[[1,3],[2]]', '2', 1, 'float', 'Odd total length'),
(14, 2, '[[1,2],[3,4]]', '2.5', 1, 'float', 'Even total length'),
(14, 3, '[[0,0],[0,0]]', '0', 0, 'float', 'All zeroes'),
(14, 4, '[[],[1,2,3]]', '2', 0, 'float', 'One empty array');

-- #15 Word Ladder
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(15, 1, '["hit","cog",["hot","dot","dog","lot","log","cog"]]', '5', 1, 'exact', 'Standard ladder'),
(15, 2, '["hit","cog",["hot","dot","dog","lot","log"]]', '0', 1, 'exact', 'End word missing'),
(15, 3, '["a","c",["a","b","c"]]', '2', 0, 'exact', 'Single letter change');

-- #16 Invert Binary Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(16, 1, '[[4,2,7,1,3,6,9]]', '[4,7,2,9,6,3,1]', 1, 'exact', 'Full binary tree'),
(16, 2, '[[2,1,3]]', '[2,3,1]', 1, 'exact', 'Three nodes'),
(16, 3, '[[]]', '[]', 0, 'exact', 'Empty tree');

-- #19 Symmetric Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(19, 1, '[[1,2,2,3,4,4,3]]', 'true', 1, 'exact', 'Symmetric'),
(19, 2, '[[1,2,2,null,3,null,3]]', 'false', 1, 'exact', 'Asymmetric'),
(19, 3, '[[1]]', 'true', 0, 'exact', 'Single node');

-- #20 Linked List Cycle
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(20, 1, '[[3,2,0,-4],1]', 'true', 1, 'exact', 'Cycle at index 1'),
(20, 2, '[[1],-1]', 'false', 1, 'exact', 'No cycle'),
(20, 3, '[[1,2],0]', 'true', 0, 'exact', 'Cycle at head'),
(20, 4, '[[],-1]', 'false', 0, 'exact', 'Empty list');

-- #21 Maximum Depth of Binary Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(21, 1, '[[3,9,20,null,null,15,7]]', '3', 1, 'exact', 'Depth 3'),
(21, 2, '[[1,null,2]]', '2', 1, 'exact', 'Depth 2'),
(21, 3, '[[]]', '0', 0, 'exact', 'Empty tree');

-- #27 Diameter of Binary Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(27, 1, '[[1,2,3,4,5]]', '3', 1, 'exact', 'Diameter 3'),
(27, 2, '[[1,2]]', '1', 1, 'exact', 'Diameter 1'),
(27, 3, '[[1]]', '0', 0, 'exact', 'Single node');

-- #31 Add Two Numbers
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(31, 1, '[[2,4,3],[5,6,4]]', '[7,0,8]', 1, 'exact', '342 + 465 = 807'),
(31, 2, '[[0],[0]]', '[0]', 1, 'exact', 'Zero sum'),
(31, 3, '[[9,9,9,9,9,9,9],[9,9,9,9]]', '[8,9,9,9,0,0,0,1]', 0, 'exact', 'Carry chain');

-- #32 Longest Palindromic Substring
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(32, 1, '["cbbd"]', '"bb"', 1, 'exact', 'Even palindrome'),
(32, 2, '["racecar"]', '"racecar"', 1, 'exact', 'Full odd palindrome'),
(32, 3, '["forgeeksskeegfor"]', '"geeksskeeg"', 0, 'exact', 'Long inner palindrome'),
(32, 4, '["a"]', '"a"', 0, 'exact', 'Single character');

-- #34 3Sum
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(34, 1, '[[-1,0,1,2,-1,-4]]', '[[-1,-1,2],[-1,0,1]]', 1, 'unordered_groups', 'Sample 1'),
(34, 2, '[[0,1,1]]', '[]', 1, 'unordered_groups', 'No solution'),
(34, 3, '[[0,0,0]]', '[[0,0,0]]', 0, 'unordered_groups', 'All zeros');

-- #35 Letter Combinations of a Phone Number
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(35, 1, '["23"]', '["ad","ae","af","bd","be","bf","cd","ce","cf"]', 1, 'unordered_array', 'Two digits'),
(35, 2, '[""]', '[]', 1, 'unordered_array', 'Empty string'),
(35, 3, '["2"]', '["a","b","c"]', 0, 'unordered_array', 'Single digit');

-- #36 Remove Nth Node From End of List
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(36, 1, '[[1,2,3,4,5],2]', '[1,2,3,5]', 1, 'exact', 'Remove middle'),
(36, 2, '[[1],1]', '[]', 1, 'exact', 'Remove only element'),
(36, 3, '[[1,2],1]', '[1]', 0, 'exact', 'Remove tail'),
(36, 4, '[[1,2],2]', '[2]', 0, 'exact', 'Remove head');

-- #37 Generate Parentheses
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(37, 1, '[3]', '["((()))","(()())","(())()","()(())","()()()"]', 1, 'unordered_array', 'n = 3'),
(37, 2, '[1]', '["()"]', 1, 'unordered_array', 'n = 1'),
(37, 3, '[2]', '["(())","()()"]', 0, 'unordered_array', 'n = 2');

-- #38 Next Permutation
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(38, 1, '[[1,2,3]]', '[1,3,2]', 1, 'exact', 'Sample 1'),
(38, 2, '[[3,2,1]]', '[1,2,3]', 1, 'exact', 'Wrap around'),
(38, 3, '[[1,1,5]]', '[1,5,1]', 0, 'exact', 'Duplicates'),
(38, 4, '[[1,3,2]]', '[2,1,3]', 0, 'exact', 'Pivot swap');

-- #39 Search in Rotated Sorted Array
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(39, 1, '[[4,5,6,7,0,1,2],0]', '4', 1, 'exact', 'Found in right half'),
(39, 2, '[[4,5,6,7,0,1,2],3]', '-1', 1, 'exact', 'Missing target'),
(39, 3, '[[1],0]', '-1', 0, 'exact', 'Single missing'),
(39, 4, '[[5,1,3],5]', '0', 0, 'exact', 'Found at index 0');

-- #40 Combination Sum
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(40, 1, '[[2,3,6,7],7]', '[[2,2,3],[7]]', 1, 'unordered_groups', 'Sample 1'),
(40, 2, '[[2,3,5],8]', '[[2,2,2,2],[2,3,3],[3,5]]', 1, 'unordered_groups', 'Sample 2'),
(40, 3, '[[2],1]', '[]', 0, 'unordered_groups', 'Impossible target');

-- #41 Permutations
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(41, 1, '[[1,2,3]]', '[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]', 1, 'unordered_array', '3 elements'),
(41, 2, '[[0,1]]', '[[0,1],[1,0]]', 1, 'unordered_array', '2 elements'),
(41, 3, '[[1]]', '[[1]]', 0, 'unordered_array', '1 element');

-- #42 Rotate Image
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(42, 1, '[[[1,2,3],[4,5,6],[7,8,9]]]', '[[7,4,1],[8,5,2],[9,6,3]]', 1, 'exact', '3x3 matrix'),
(42, 2, '[[[5,1,9,11],[2,4,8,10],[13,3,6,7],[15,14,12,16]]]', '[[15,13,2,5],[14,3,4,1],[12,6,8,9],[16,7,10,11]]', 1, 'exact', '4x4 matrix'),
(42, 3, '[[[1]]]', '[[1]]', 0, 'exact', '1x1 matrix');

-- #43 Group Anagrams
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(43, 1, '[["eat","tea","tan","ate","nat","bat"]]', '[["bat"],["nat","tan"],["ate","eat","tea"]]', 1, 'unordered_groups', 'Sample 1'),
(43, 2, '[[""]]', '[[""]]', 1, 'unordered_groups', 'Empty string'),
(43, 3, '[["a"]]', '[["a"]]', 0, 'unordered_groups', 'Single char');

-- #46 Minimum Path Sum
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(46, 1, '[[[1,3,1],[1,5,1],[4,2,1]]]', '7', 1, 'exact', '3x3 grid'),
(46, 2, '[[[1,2,3],[4,5,6]]]', '12', 1, 'exact', '2x3 grid'),
(46, 3, '[[[5]]]', '5', 0, 'exact', '1x1 grid');

-- #47 Word Search
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(47, 1, '[[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]],"ABCCED"]', 'true', 1, 'exact', 'Exists'),
(47, 2, '[[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]],"SEE"]', 'true', 1, 'exact', 'Exists short'),
(47, 3, '[[["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]],"ABCB"]', 'false', 0, 'exact', 'Cannot reuse cell');

-- #48 Validate Binary Search Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(48, 1, '[[2,1,3]]', 'true', 1, 'exact', 'Valid BST'),
(48, 2, '[[5,1,4,null,null,3,6]]', 'false', 1, 'exact', 'Invalid right child'),
(48, 3, '[[5,4,6,null,null,3,7]]', 'false', 0, 'exact', 'Violates ancestor bound');

-- #49 Kth Largest Element in an Array
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(49, 1, '[[3,2,1,5,6,4],2]', '5', 1, 'exact', 'Sample 1'),
(49, 2, '[[3,2,3,1,2,4,5,5,6],4]', '4', 1, 'exact', 'With duplicates'),
(49, 3, '[[-1,-1],2]', '-1', 0, 'exact', 'Negatives');

-- #50 Top K Frequent Elements
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(50, 1, '[[1,1,1,2,2,3],2]', '[1,2]', 1, 'unordered_array', 'Sample 1'),
(50, 2, '[[1],1]', '[1]', 1, 'unordered_array', 'Single element'),
(50, 3, '[[4,1,-1,2,-1,2,3],2]', '[-1,2]', 0, 'unordered_array', 'Negative values');

-- #51 Course Schedule
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(51, 1, '[2,[[1,0]]]', 'true', 1, 'exact', 'Acyclic'),
(51, 2, '[2,[[1,0],[0,1]]]', 'false', 1, 'exact', 'Cycle'),
(51, 3, '[4,[[1,0],[2,1],[3,2]]]', 'true', 0, 'exact', 'Chain');

-- #54 Number of Provinces
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(54, 1, '[[[1,1,0],[1,1,0],[0,0,1]]]', '2', 1, 'exact', 'Two provinces'),
(54, 2, '[[[1,0,0],[0,1,0],[0,0,1]]]', '3', 1, 'exact', 'Three isolated'),
(54, 3, '[[[1,1,1],[1,1,1],[1,1,1]]]', '1', 0, 'exact', 'Fully connected');

-- #55 Decode Ways
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(55, 1, '["12"]', '2', 1, 'exact', 'AB or L'),
(55, 2, '["226"]', '3', 1, 'exact', 'Three decodings'),
(55, 3, '["06"]', '0', 0, 'exact', 'Leading zero'),
(55, 4, '["11106"]', '2', 0, 'exact', 'Zero in middle');

-- #57 N-Queens
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(57, 1, '[4]', '[[".Q..","...Q","Q...","..Q."],["..Q.","Q...","...Q",".Q.."]]', 1, 'unordered_array', 'n = 4'),
(57, 2, '[1]', '[["Q"]]', 1, 'unordered_array', 'n = 1'),
(57, 3, '[2]', '[]', 0, 'unordered_array', 'n = 2 impossible');

-- #58 Merge k Sorted Lists
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(58, 1, '[[[1,4,5],[1,3,4],[2,6]]]', '[1,1,2,3,4,4,5,6]', 1, 'exact', 'Three sorted lists'),
(58, 2, '[[]]', '[]', 1, 'exact', 'Empty outer list'),
(58, 3, '[[[]]]', '[]', 0, 'exact', 'Single empty list');

-- #61 Longest Valid Parentheses
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(61, 1, '["(()"]', '2', 1, 'exact', 'Sample 1'),
(61, 2, '[")()())"]', '4', 1, 'exact', 'Sample 2'),
(61, 3, '[""]', '0', 0, 'exact', 'Empty'),
(61, 4, '["()(()"]', '2', 0, 'exact', 'Broken middle');

-- #62 Regular Expression Matching
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(62, 1, '["aa","a"]', 'false', 1, 'exact', 'Length mismatch'),
(62, 2, '["aa","a*"]', 'true', 1, 'exact', 'Star quantifier'),
(62, 3, '["ab",".*"]', 'true', 0, 'exact', 'Dot star'),
(62, 4, '["aab","c*a*b"]', 'true', 0, 'exact', 'Zero occurrence star');

-- #63 Sliding Window Maximum
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(63, 1, '[[1,3,-1,-3,5,3,6,7],3]', '[3,3,5,5,6,7]', 1, 'exact', 'Sample 1'),
(63, 2, '[[1],1]', '[1]', 1, 'exact', 'Single element'),
(63, 3, '[[9,11],2]', '[11]', 0, 'exact', 'Full window'),
(63, 4, '[[4,-2],2]', '[4]', 0, 'exact', 'Negative second');

-- #64 Serialize and Deserialize Binary Tree
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(64, 1, '[[1,2,3,null,null,4,5]]', '[1,2,3,null,null,4,5]', 1, 'exact', 'Standard tree'),
(64, 2, '[[]]', '[]', 1, 'exact', 'Empty tree'),
(64, 3, '[[1]]', '[1]', 0, 'exact', 'Single node');

-- #65 Largest Rectangle in Histogram
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(65, 1, '[[2,1,5,6,2,3]]', '10', 1, 'exact', 'Sample 1'),
(65, 2, '[[2,4]]', '4', 1, 'exact', 'Sample 2'),
(65, 3, '[[1,1,1,1]]', '4', 0, 'exact', 'Flat bars'),
(65, 4, '[[0]]', '0', 0, 'exact', 'Zero height');
