-- File: database/migrations/003_problem_test_cases.sql
-- Real structured test-case database (sample + hidden test cases) for automated grading

CREATE TABLE IF NOT EXISTS problem_test_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    problem_id INTEGER NOT NULL,
    case_index INTEGER NOT NULL,
    args_json TEXT NOT NULL,
    expected_json TEXT NOT NULL,
    is_sample INTEGER DEFAULT 0,
    compare_mode TEXT DEFAULT 'exact',
    description TEXT DEFAULT '',
    FOREIGN KEY (problem_id) REFERENCES problems(id) ON DELETE CASCADE,
    UNIQUE(problem_id, case_index)
);

CREATE INDEX IF NOT EXISTS idx_test_cases_problem ON problem_test_cases(problem_id, is_sample, case_index);

-- Ensure flagship problem rows exist in `problems` for foreign-key integrity
INSERT OR IGNORE INTO problems (id, _id, slug, title, description, input_description, output_description, samples, difficulty, tags, acceptance, xp) VALUES
(4, 'OJ-004', 'binary-search', 'Binary Search', 'Tìm chỉ số của target trong mảng tăng dần nums, trả về -1 nếu không tồn tại.', 'nums: int[], target: int', 'int index hoặc -1', '[]', 'Easy', '["Binary Search","Arrays"]', 73, 40),
(6, 'OJ-006', 'merge-sorted-arrays', 'Merge Sorted Arrays', 'Trộn hai mảng số nguyên đã sắp xếp tăng dần thành một mảng tăng dần.', 'nums1: int[], nums2: int[]', 'int[]', '[]', 'Easy', '["Arrays","Sorting"]', 65, 45),
(8, 'OJ-008', 'longest-substring', 'Longest Substring Without Repeating Characters', 'Tìm độ dài chuỗi con liên tiếp dài nhất không chứa ký tự lặp lại.', 's: string', 'int', '[]', 'Medium', '["Strings","Sliding Window"]', 43, 90),
(10, 'OJ-010', 'coin-change', 'Coin Change', 'Tìm số lượng đồng xu ít nhất tạo thành tổng amount, trả về -1 nếu không thể.', 'coins: int[], amount: int', 'int', '[]', 'Medium', '["DP"]', 46, 100),
(12, 'OJ-012', 'merge-intervals', 'Merge Intervals', 'Gộp tất cả các khoảng chồng lấp và trả về danh sách khoảng đã gộp.', 'intervals: int[][]', 'int[][]', '[]', 'Medium', '["Arrays","Sorting"]', 52, 90),
(17, 'OJ-017', 'best-time-to-buy-and-sell-stock', 'Best Time to Buy and Sell Stock', 'Tìm lợi nhuận lớn nhất từ một lần mua và một lần bán cổ phiếu.', 'prices: int[]', 'int', '[]', 'Easy', '["Arrays","Greedy"]', 62, 45),
(18, 'OJ-018', 'climbing-stairs', 'Climbing Stairs', 'Đếm số cách leo n bậc thang khi mỗi bước có thể đi 1 hoặc 2 bậc.', 'n: int', 'int', '[]', 'Easy', '["DP","Math"]', 55, 40),
(22, 'OJ-022', 'single-number', 'Single Number', 'Tìm phần tử duy nhất xuất hiện một lần trong mảng mà mọi phần tử khác xuất hiện hai lần.', 'nums: int[]', 'int', '[]', 'Easy', '["Bit Manipulation","Arrays"]', 73, 40),
(23, 'OJ-023', 'majority-element', 'Majority Element', 'Tìm phần tử xuất hiện nhiều hơn n/2 lần trong mảng.', 'nums: int[]', 'int', '[]', 'Easy', '["Arrays","Hash Map"]', 66, 40),
(24, 'OJ-024', 'reverse-string', 'Reverse String', 'Đảo ngược chuỗi ký tự đầu vào.', 's: string', 'string', '[]', 'Easy', '["Two Pointers","Strings"]', 82, 25),
(25, 'OJ-025', 'contains-duplicate', 'Contains Duplicate', 'Trả về true nếu có phần tử xuất hiện ít nhất 2 lần, ngược lại false.', 'nums: int[]', 'boolean', '[]', 'Easy', '["Arrays","Hash Map"]', 63, 35),
(26, 'OJ-026', 'move-zeroes', 'Move Zeroes', 'Dồn toàn bộ số 0 về cuối mảng và giữ nguyên thứ tự các phần tử khác 0.', 'nums: int[]', 'int[]', '[]', 'Easy', '["Arrays","Two Pointers"]', 64, 40),
(28, 'OJ-028', 'palindrome-number', 'Palindrome Number', 'Kiểm tra số nguyên x có phải là số đối xứng hay không.', 'x: int', 'boolean', '[]', 'Easy', '["Math"]', 56, 35),
(29, 'OJ-029', 'roman-to-integer', 'Roman to Integer', 'Chuyển chuỗi số La Mã sang số nguyên.', 's: string', 'int', '[]', 'Easy', '["Hash Map","Strings"]', 61, 35),
(30, 'OJ-030', 'longest-common-prefix', 'Longest Common Prefix', 'Tìm tiền tố chung dài nhất của mảng chuỗi.', 'strs: string[]', 'string', '[]', 'Easy', '["Strings"]', 44, 40),
(33, 'OJ-033', 'container-with-most-water', 'Container With Most Water', 'Tìm diện tích lớn nhất có thể chứa nước giữa hai cột.', 'height: int[]', 'int', '[]', 'Medium', '["Two Pointers","Greedy"]', 56, 90),
(44, 'OJ-044', 'jump-game', 'Jump Game', 'Kiểm tra có thể nhảy từ chỉ số 0 tới chỉ số cuối cùng hay không.', 'nums: int[]', 'boolean', '[]', 'Medium', '["Greedy","DP"]', 40, 90),
(45, 'OJ-045', 'unique-paths', 'Unique Paths', 'Đếm số đường đi duy nhất trên lưới m x n chỉ đi xuống hoặc sang phải.', 'm: int, n: int', 'int', '[]', 'Medium', '["DP","Math"]', 65, 90),
(52, 'OJ-052', 'product-of-array-except-self', 'Product of Array Except Self', 'Trả về mảng tích các phần tử ngoại trừ chính nó.', 'nums: int[]', 'int[]', '[]', 'Medium', '["Arrays","Prefix Sum"]', 66, 95),
(53, 'OJ-053', 'house-robber', 'House Robber', 'Tìm tổng tiền lớn nhất có thể lấy mà không lấy hai nhà kề nhau.', 'nums: int[]', 'int', '[]', 'Medium', '["DP"]', 51, 90),
(56, 'OJ-056', 'trapping-rain-water', 'Trapping Rain Water', 'Tính tổng lượng nước mưa đọng lại giữa các cột địa hình.', 'height: int[]', 'int', '[]', 'Hard', '["Two Pointers","Stack"]', 62, 180),
(59, 'OJ-059', 'edit-distance', 'Edit Distance', 'Tính số phép biến đổi ít nhất (chèn, xóa, thay thế) từ word1 sang word2.', 'word1: string, word2: string', 'int', '[]', 'Hard', '["DP","Strings"]', 57, 185),
(60, 'OJ-060', 'first-missing-positive', 'First Missing Positive', 'Tìm số nguyên dương nhỏ nhất không xuất hiện trong mảng.', 'nums: int[]', 'int', '[]', 'Hard', '["Arrays","Hash Map"]', 38, 190);

-- ==========================================================================
-- REAL TEST CASES (Sample is_sample=1 + Hidden is_sample=0)
-- ==========================================================================

-- #1 Hello World
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(1, 1, '[]', '"Hello, CodeCampus!"', 1, 'exact', 'Default greeting'),
(1, 2, '["Alex"]', '"Hello, CodeCampus!"', 1, 'exact', 'Greeting with optional arg'),
(1, 3, '[""]', '"Hello, CodeCampus!"', 0, 'exact', 'Greeting with empty arg');

-- #2 Two Sum (unordered_array so [0,1] and [1,0] both pass)
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(2, 1, '[[2, 7, 11, 15], 9]', '[0, 1]', 1, 'unordered_array', 'Sample 1'),
(2, 2, '[[3, 2, 4], 6]', '[1, 2]', 1, 'unordered_array', 'Sample 2'),
(2, 3, '[[3, 3], 6]', '[0, 1]', 0, 'unordered_array', 'Duplicate elements'),
(2, 4, '[[-3, 4, 3, 90], 0]', '[0, 2]', 0, 'unordered_array', 'Negative numbers'),
(2, 5, '[[0, 4, 3, 0], 0]', '[0, 3]', 0, 'unordered_array', 'Zero target');

-- #3 Valid Parentheses
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(3, 1, '["()[]{}"]', 'true', 1, 'exact', 'Multiple valid pairs'),
(3, 2, '["(]"]', 'false', 1, 'exact', 'Mismatched pair'),
(3, 3, '["({[]})"]', 'true', 0, 'exact', 'Deeply nested'),
(3, 4, '["([)]"]', 'false', 0, 'exact', 'Interleaved invalid'),
(3, 5, '["("]', 'false', 0, 'exact', 'Unclosed single bracket');

-- #4 Binary Search
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(4, 1, '[[-1, 0, 3, 5, 9, 12], 9]', '4', 1, 'exact', 'Target present'),
(4, 2, '[[-1, 0, 3, 5, 9, 12], 2]', '-1', 1, 'exact', 'Target absent'),
(4, 3, '[[5], 5]', '0', 0, 'exact', 'Single element match'),
(4, 4, '[[1, 2, 3, 4, 5], 1]', '0', 0, 'exact', 'First boundary'),
(4, 5, '[[1, 2, 3, 4, 5], 5]', '4', 0, 'exact', 'Last boundary');

-- #6 Merge Sorted Arrays
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(6, 1, '[[1, 2, 4], [1, 3, 4]]', '[1, 1, 2, 3, 4, 4]', 1, 'exact', 'Standard merge'),
(6, 2, '[[], [0]]', '[0]', 1, 'exact', 'Empty first array'),
(6, 3, '[[-5, 0, 3], [-2, 4]]', '[-5, -2, 0, 3, 4]', 0, 'exact', 'Negative values'),
(6, 4, '[[1, 2], []]', '[1, 2]', 0, 'exact', 'Empty second array');

-- #7 Maximum Subarray
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(7, 1, '[[-2, 1, -3, 4, -1, 2, 1, -5, 4]]', '6', 1, 'exact', 'Classic Kadane'),
(7, 2, '[[1]]', '1', 1, 'exact', 'Single element'),
(7, 3, '[[5, 4, -1, 7, 8]]', '23', 0, 'exact', 'Whole array optimal'),
(7, 4, '[[-3, -2, -5, -1]]', '-1', 0, 'exact', 'All negative numbers');

-- #8 Longest Substring Without Repeating Characters
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(8, 1, '["abcabcbb"]', '3', 1, 'exact', 'Sample 1'),
(8, 2, '["bbbbb"]', '1', 1, 'exact', 'All same'),
(8, 3, '["pwwkew"]', '3', 0, 'exact', 'Sliding window shrink'),
(8, 4, '[""]', '0', 0, 'exact', 'Empty string'),
(8, 5, '["dvdf"]', '3', 0, 'exact', 'Overlap restart');

-- #10 Coin Change
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(10, 1, '[[1, 2, 5], 11]', '3', 1, 'exact', '5+5+1'),
(10, 2, '[[2], 3]', '-1', 1, 'exact', 'Impossible amount'),
(10, 3, '[[1], 0]', '0', 0, 'exact', 'Zero amount'),
(10, 4, '[[1, 3, 4], 6]', '2', 0, 'exact', 'Greedy fails (3+3 vs 4+1+1)');

-- #12 Merge Intervals
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(12, 1, '[[[1, 3], [2, 6], [8, 10], [15, 18]]]', '[[1, 6], [8, 10], [15, 18]]', 1, 'exact', 'Standard overlap'),
(12, 2, '[[[1, 4], [4, 5]]]', '[[1, 5]]', 1, 'exact', 'Touching boundary'),
(12, 3, '[[[1, 4], [0, 4]]]', '[[0, 4]]', 0, 'exact', 'Unsorted intervals'),
(12, 4, '[[[1, 10], [2, 3], [4, 5]]]', '[[1, 10]]', 0, 'exact', 'Contained intervals');

-- #17 Best Time to Buy and Sell Stock
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(17, 1, '[[7, 1, 5, 3, 6, 4]]', '5', 1, 'exact', 'Buy 1 sell 6'),
(17, 2, '[[7, 6, 4, 3, 1]]', '0', 1, 'exact', 'Monotonically decreasing'),
(17, 3, '[[2, 4, 1]]', '2', 0, 'exact', 'Min at end'),
(17, 4, '[[1, 2]]', '1', 0, 'exact', 'Two days');

-- #18 Climbing Stairs
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(18, 1, '[2]', '2', 1, 'exact', 'n=2'),
(18, 2, '[3]', '3', 1, 'exact', 'n=3'),
(18, 3, '[5]', '8', 0, 'exact', 'n=5'),
(18, 4, '[10]', '89', 0, 'exact', 'n=10');

-- #22 Single Number
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(22, 1, '[[2, 2, 1]]', '1', 1, 'exact', 'Sample 1'),
(22, 2, '[[4, 1, 2, 1, 2]]', '4', 1, 'exact', 'Sample 2'),
(22, 3, '[[1]]', '1', 0, 'exact', 'Single element'),
(22, 4, '[[-1, -1, -2]]', '-2', 0, 'exact', 'Negative values');

-- #23 Majority Element
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(23, 1, '[[3, 2, 3]]', '3', 1, 'exact', 'Sample 1'),
(23, 2, '[[2, 2, 1, 1, 1, 2, 2]]', '2', 1, 'exact', 'Sample 2'),
(23, 3, '[[1]]', '1', 0, 'exact', 'Single element'),
(23, 4, '[[6, 5, 5]]', '5', 0, 'exact', 'Minority first');

-- #24 Reverse String
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(24, 1, '["hello"]', '"olleh"', 1, 'exact', 'Basic string'),
(24, 2, '["CodeCampus"]', '"supmaCedoC"', 1, 'exact', 'Mixed case'),
(24, 3, '[""]', '""', 0, 'exact', 'Empty string'),
(24, 4, '["a"]', '"a"', 0, 'exact', 'Single char');

-- #25 Contains Duplicate
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(25, 1, '[[1, 2, 3, 1]]', 'true', 1, 'exact', 'Has duplicate'),
(25, 2, '[[1, 2, 3, 4]]', 'false', 1, 'exact', 'All distinct'),
(25, 3, '[[1, 1, 1, 3, 3, 4, 3, 2, 4, 2]]', 'true', 0, 'exact', 'Many duplicates'),
(25, 4, '[[]]', 'false', 0, 'exact', 'Empty array');

-- #26 Move Zeroes
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(26, 1, '[[0, 1, 0, 3, 12]]', '[1, 3, 12, 0, 0]', 1, 'exact', 'Sample 1'),
(26, 2, '[[0]]', '[0]', 1, 'exact', 'Single zero'),
(26, 3, '[[1, 2, 3]]', '[1, 2, 3]', 0, 'exact', 'No zeroes'),
(26, 4, '[[0, 0, 1]]', '[1, 0, 0]', 0, 'exact', 'Leading zeroes');

-- #28 Palindrome Number
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(28, 1, '[121]', 'true', 1, 'exact', 'Positive palindrome'),
(28, 2, '[-121]', 'false', 1, 'exact', 'Negative number'),
(28, 3, '[10]', 'false', 0, 'exact', 'Trailing zero'),
(28, 4, '[0]', 'true', 0, 'exact', 'Zero');

-- #29 Roman to Integer
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(29, 1, '["III"]', '3', 1, 'exact', 'Additive'),
(29, 2, '["LVIII"]', '58', 1, 'exact', 'Mixed'),
(29, 3, '["MCMXCIV"]', '1994', 0, 'exact', 'Subtractive cases'),
(29, 4, '["IX"]', '9', 0, 'exact', 'Single subtraction');

-- #30 Longest Common Prefix
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(30, 1, '[["flower", "flow", "flight"]]', '"fl"', 1, 'exact', 'Common prefix'),
(30, 2, '[["dog", "racecar", "car"]]', '""', 1, 'exact', 'No prefix'),
(30, 3, '[["a"]]', '"a"', 0, 'exact', 'Single string'),
(30, 4, '[["ab", "a"]]', '"a"', 0, 'exact', 'Shorter later');

-- #33 Container With Most Water
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(33, 1, '[[1, 8, 6, 2, 5, 4, 8, 3, 7]]', '49', 1, 'exact', 'Sample 1'),
(33, 2, '[[1, 1]]', '1', 1, 'exact', 'Two bars'),
(33, 3, '[[4, 3, 2, 1, 4]]', '16', 0, 'exact', 'Equal ends'),
(33, 4, '[[1, 2, 1]]', '2', 0, 'exact', 'Peak middle');

-- #44 Jump Game
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(44, 1, '[[2, 3, 1, 1, 4]]', 'true', 1, 'exact', 'Reachable'),
(44, 2, '[[3, 2, 1, 0, 4]]', 'false', 1, 'exact', 'Trapped at zero'),
(44, 3, '[[0]]', 'true', 0, 'exact', 'Already at end'),
(44, 4, '[[2, 0, 0]]', 'true', 0, 'exact', 'Exact jump to end');

-- #45 Unique Paths
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(45, 1, '[3, 7]', '28', 1, 'exact', '3x7 grid'),
(45, 2, '[3, 2]', '3', 1, 'exact', '3x2 grid'),
(45, 3, '[1, 1]', '1', 0, 'exact', '1x1 grid'),
(45, 4, '[7, 3]', '28', 0, 'exact', 'Symmetric 7x3');

-- #52 Product of Array Except Self
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(52, 1, '[[1, 2, 3, 4]]', '[24, 12, 8, 6]', 1, 'exact', 'Positive array'),
(52, 2, '[[-1, 1, 0, -3, 3]]', '[0, 0, 9, 0, 0]', 1, 'exact', 'Single zero'),
(52, 3, '[[0, 0]]', '[0, 0]', 0, 'exact', 'Multiple zeroes'),
(52, 4, '[[2, 3]]', '[3, 2]', 0, 'exact', 'Two elements');

-- #53 House Robber
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(53, 1, '[[1, 2, 3, 1]]', '4', 1, 'exact', 'Sample 1'),
(53, 2, '[[2, 7, 9, 3, 1]]', '12', 1, 'exact', 'Sample 2'),
(53, 3, '[[2, 1, 1, 2]]', '4', 0, 'exact', 'Skip two middle'),
(53, 4, '[[5]]', '5', 0, 'exact', 'Single house');

-- #56 Trapping Rain Water
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(56, 1, '[[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]]', '6', 1, 'exact', 'Sample 1'),
(56, 2, '[[4, 2, 0, 3, 2, 5]]', '9', 1, 'exact', 'Sample 2'),
(56, 3, '[[1, 2, 3, 4]]', '0', 0, 'exact', 'Increasing'),
(56, 4, '[[3, 0, 2, 0, 4]]', '7', 0, 'exact', 'Double basin');

-- #59 Edit Distance
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(59, 1, '["horse", "ros"]', '3', 1, 'exact', 'Sample 1'),
(59, 2, '["intention", "execution"]', '5', 1, 'exact', 'Sample 2'),
(59, 3, '["", "abc"]', '3', 0, 'exact', 'Empty source'),
(59, 4, '["same", "same"]', '0', 0, 'exact', 'Identical');

-- #60 First Missing Positive
INSERT OR IGNORE INTO problem_test_cases (problem_id, case_index, args_json, expected_json, is_sample, compare_mode, description) VALUES
(60, 1, '[[1, 2, 0]]', '3', 1, 'exact', 'Sample 1'),
(60, 2, '[[3, 4, -1, 1]]', '2', 1, 'exact', 'Sample 2'),
(60, 3, '[[7, 8, 9, 11, 12]]', '1', 0, 'exact', 'Missing 1'),
(60, 4, '[[1]]', '2', 0, 'exact', 'Single 1');
