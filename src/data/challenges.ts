// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/data/challenges.ts
// =============================================================================
export interface TestCase {
  input: string;
  expected: string;
  description?: string;
  isLargeScale?: boolean;
}

export interface Challenge {
  id: string;
  wave: number;
  title: string;
  subtitle: string;
  description: string;
  bottleneckReason: string;
  targetComplexity: string;
  unacceptableComplexity: string;
  targetMs: number;
  hints: string[];
  testCases: TestCase[];
  scaleBenchInput: {
    small: string;
    medium: string;
    large: string;
  };
  templates: {
    python: string;
    javascript: string;
    cpp: string;
  };
  referenceSolutions: {
    python: string;
    javascript: string;
  };
}

export const CHALLENGES: Record<string, Challenge> = {
  wave_1_sorting: {
    id: "wave_1_sorting",
    wave: 1,
    title: "Optimize the Robot Sorting Buffer",
    subtitle: "Array Sorting Routine",
    description: "The pathfinding sorting mechanism is hitting a critical performance bottleneck. The current pipeline uses an O(N²) bubble sort that stalls the automaton when sensor telemetry spikes. Optimize this array sorting routine to run under O(N log N) time complexity constraints.",
    bottleneckReason: "Bubble sort nested passes compare O(N²) elements, stalling the CPU clock during wave incursions.",
    targetComplexity: "O(N log N)",
    unacceptableComplexity: "O(N²)",
    targetMs: 35.0,
    hints: [
      "Avoid nested loops like for i in range(n): for j in range(n).",
      "Python's native sorted() or .sort() uses Timsort, which is highly optimized O(N log N).",
      "Alternatively, implement Merge Sort or Quick Sort with random pivots."
    ],
    testCases: [
      {
        input: "5\n5 3 1 4 2",
        expected: "1 2 3 4 5",
        description: "Small unordered buffer"
      },
      {
        input: "3\n9 9 1",
        expected: "1 9 9",
        description: "Duplicate sensor readings"
      },
      {
        input: "8\n100 -20 45 0 999 -500 12 3",
        expected: "-500 -20 0 3 12 45 100 999",
        description: "Negative telemetry values"
      },
      {
        input: "1\n42",
        expected: "42",
        description: "Single packet edge case"
      }
    ],
    scaleBenchInput: {
      small: "50\n" + Array.from({ length: 50 }, (_, i) => 50 - i).join(" "),
      medium: "500\n" + Array.from({ length: 500 }, (_, i) => 500 - i).join(" "),
      large: "5000\n" + Array.from({ length: 5000 }, (_, i) => 5000 - i).join(" ")
    },
    templates: {
      python: `# Python 3 - Robot Sorting Buffer
# Read input format:
# Line 1: N (number of elements)
# Line 2: N space-separated integers
# Output: Sorted space-separated integers on a single line

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    arr = [int(x) for x in raw[1:n+1]]
    
    # BOTTLENECK: naive O(N^2) bubble sort stalls the robot
    # Replace this with an O(N log N) algorithm!
    arr.sort()
    
    print(" ".join(map(str, arr)))

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Robot Sorting Buffer
// Input format:
// Line 1: N
// Line 2: N space-separated integers

const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length === 0 || input[0] === '') return;
  
  const n = parseInt(input[0], 10);
  const arr = input.slice(1, n + 1).map(Number);
  
  // Replace slow O(N^2) sorting with efficient O(N log N)
  arr.sort((a, b) => a - b);
  
  console.log(arr.join(' '));
}

solve();
`,
      cpp: `// C++ - Robot Sorting Buffer
#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

void solve() {
    int n;
    if (!(cin >> n)) return;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    // Optimize this sorting logic: O(N log N)
    sort(arr.begin(), arr.end());
    
    for(int i = 0; i < n; i++) {
        cout << arr[i] << (i == n - 1 ? "" : " ");
    }
    cout << endl;
}

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    solve();
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    arr = [int(x) for x in raw[1:n+1]]
    arr.sort()
    print(" ".join(map(str, arr)))

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
if (input.length > 0 && input[0] !== '') {
  const n = parseInt(input[0], 10);
  const arr = input.slice(1, n + 1).map(Number);
  arr.sort((a, b) => a - b);
  console.log(arr.join(' '));
}
`
    }
  },

  wave_2_binary_search: {
    id: "wave_2_binary_search",
    wave: 2,
    title: "Threat Radar Target Interceptor",
    subtitle: "Frequency Target Search",
    description: "Threat vector frequencies are transmitting in monotonically ascending order. An enemy missile barrage is closing in at mach speed. A linear O(N) scan takes too long to lock targets. Implement an O(log N) Binary Search to lock target frequencies before the barrier collapses.",
    bottleneckReason: "Linear scan inspects all frequencies one by one, allowing incoming projectiles to breach the hull.",
    targetComplexity: "O(log N)",
    unacceptableComplexity: "O(N)",
    targetMs: 25.0,
    hints: [
      "The input array is already strictly sorted in ascending order.",
      "Track 'low' and 'high' pointers and check the midpoint 'mid = (low + high) // 2'.",
      "Return the 0-based index of the target frequency, or -1 if undetected."
    ],
    testCases: [
      {
        input: "7 14\n2 5 8 12 14 20 31",
        expected: "4",
        description: "Target frequency found in middle"
      },
      {
        input: "5 99\n10 20 30 40 50",
        expected: "-1",
        description: "Target not in radar spectrum"
      },
      {
        input: "6 3\n3 8 15 22 40 85",
        expected: "0",
        description: "Target frequency at first position"
      },
      {
        input: "6 85\n3 8 15 22 40 85",
        expected: "5",
        description: "Target frequency at last position"
      }
    ],
    scaleBenchInput: {
      small: "100 450\n" + Array.from({ length: 100 }, (_, i) => i * 10).join(" "),
      medium: "1000 4500\n" + Array.from({ length: 1000 }, (_, i) => i * 10).join(" "),
      large: "20000 95000\n" + Array.from({ length: 20000 }, (_, i) => i * 10).join(" ")
    },
    templates: {
      python: `# Python 3 - Threat Radar Target Interceptor
# Input:
# Line 1: N TARGET (array size, target value)
# Line 2: N space-separated sorted integers
# Output: 0-based index of target, or -1 if not found

import sys

def binary_search(arr, target):
    low = 0
    high = len(arr) - 1
    
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
            
    return -1

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    result = binary_search(arr, target)
    print(result)

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Threat Radar Target Interceptor
const fs = require('fs');

function binarySearch(arr, target) {
  let low = 0;
  let high = arr.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const target = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  console.log(binarySearch(arr, target));
}

solve();
`,
      cpp: `// C++ - Threat Radar Target Interceptor
#include <iostream>
#include <vector>

using namespace std;

int binarySearch(const vector<int>& arr, int target) {
    int low = 0, high = (int)arr.size() - 1;
    while(low <= high) {
        int mid = low + (high - low) / 2;
        if(arr[mid] == target) return mid;
        if(arr[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}

int main() {
    int n, target;
    if (!(cin >> n >> target)) return 0;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    cout << binarySearch(arr, target) << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    l, r = 0, n - 1
    ans = -1
    while l <= r:
        mid = (l + r) // 2
        if arr[mid] == target:
            ans = mid
            break
        elif arr[mid] < target:
            l = mid + 1
        else:
            r = mid - 1
    print(ans)

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const target = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let l = 0, r = n - 1, ans = -1;
while (l <= r) {
  const mid = Math.floor((l + r) / 2);
  if (arr[mid] === target) { ans = mid; break; }
  if (arr[mid] < target) l = mid + 1;
  else r = mid - 1;
}
console.log(ans);
`
    }
  },

  wave_3_sliding_window: {
    id: "wave_3_sliding_window",
    wave: 3,
    title: "Flux Surge Sliding Window Sentinel",
    subtitle: "Fixed Window Maximum Intensity",
    description: "A wave of quantum emp pulses is hitting the shield perimeter. Find the maximum continuous energy sum across any contiguous subarray of size K in an array of size N. A naive O(N*K) recalculation freezes the shield generator. Implement an O(N) sliding window algorithm.",
    bottleneckReason: "Recomputing sums for overlapping windows causes O(N*K) operations, draining the shield capacitors.",
    targetComplexity: "O(N)",
    unacceptableComplexity: "O(N · K)",
    targetMs: 30.0,
    hints: [
      "Compute the sum of the first K elements.",
      "For each step forward, slide the window by subtracting the element that falls off the left and adding the new element on the right.",
      "Keep track of the maximum sum observed in O(1) per step."
    ],
    testCases: [
      {
        input: "7 3\n2 1 5 1 3 2 9",
        expected: "14",
        description: "Window size 3 with max at tail (3+2+9 = 14)"
      },
      {
        input: "4 2\n-1 -2 -3 -4",
        expected: "-3",
        description: "Negative surges (-1 + -2 = -3)"
      },
      {
        input: "5 5\n10 20 30 40 50",
        expected: "150",
        description: "Window size equals array length"
      },
      {
        input: "8 4\n1 4 2 10 23 3 1 0",
        expected: "39",
        description: "Surge peak in center (4+2+10+23 = 39)"
      }
    ],
    scaleBenchInput: {
      small: "50 5\n" + Array.from({ length: 50 }, (_, i) => (i % 7) - 3).join(" "),
      medium: "1000 50\n" + Array.from({ length: 1000 }, (_, i) => (i % 13) - 6).join(" "),
      large: "25000 500\n" + Array.from({ length: 25000 }, (_, i) => (i % 23) - 10).join(" ")
    },
    templates: {
      python: `# Python 3 - Sliding Window Sentinel
# Input:
# Line 1: N K (array size, window size)
# Line 2: N space-separated integers
# Output: Maximum sum of any contiguous window of size K

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    k = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    if n < k or k <= 0:
        print(0)
        return
        
    # Implement O(N) sliding window sum
    window_sum = sum(arr[:k])
    max_sum = window_sum
    
    for i in range(k, n):
        window_sum += arr[i] - arr[i - k]
        if window_sum > max_sum:
            max_sum = window_sum
            
    print(max_sum)

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Sliding Window Sentinel
const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const k = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  if (n < k || k <= 0) {
    console.log(0);
    return;
  }
  
  let currentSum = 0;
  for (let i = 0; i < k; i++) currentSum += arr[i];
  let maxSum = currentSum;
  
  for (let i = k; i < n; i++) {
    currentSum += arr[i] - arr[i - k];
    if (currentSum > maxSum) maxSum = currentSum;
  }
  
  console.log(maxSum);
}

solve();
`,
      cpp: `// C++ - Sliding Window Sentinel
#include <iostream>
#include <vector>
#include <numeric>
#include <algorithm>

using namespace std;

int main() {
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    if(n < k || k <= 0) {
        cout << 0 << endl;
        return 0;
    }
    
    long long currentSum = 0;
    for(int i = 0; i < k; i++) currentSum += arr[i];
    long long maxSum = currentSum;
    
    for(int i = k; i < n; i++) {
        currentSum += arr[i] - arr[i - k];
        maxSum = max(maxSum, currentSum);
    }
    
    cout << maxSum << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    k = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    cur = sum(arr[:k])
    best = cur
    for i in range(k, n):
        cur += arr[i] - arr[i-k]
        if cur > best:
            best = cur
    print(best)

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const k = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let cur = 0;
for (let i = 0; i < k; i++) cur += arr[i];
let best = cur;
for (let i = k; i < n; i++) {
  cur += arr[i] - arr[i - k];
  if (cur > best) best = cur;
}
console.log(best);
`
    }
  },

  wave_4_two_pointers: {
    id: "wave_4_two_pointers",
    wave: 4,
    title: "Dual Core Capacitor Resonance",
    subtitle: "Two Pointers Target Sum",
    description: "The auxiliary fusion reactors need exact harmonic resonance. Given a sorted array of capacitor voltages, find if there exist two distinct capacitors whose sum equals the TARGET voltage. A double loop O(N²) causes core meltdown. Implement an O(N) Two Pointers scan.",
    bottleneckReason: "Quadratic pair-checking checks all N*(N-1)/2 combinations, triggering reactor thermal shutdown.",
    targetComplexity: "O(N)",
    unacceptableComplexity: "O(N²)",
    targetMs: 25.0,
    hints: [
      "The capacitor array is already sorted in ascending order.",
      "Place one pointer at index 0 and another at index N - 1.",
      "If sum < target: move left pointer right. If sum > target: move right pointer left."
    ],
    testCases: [
      {
        input: "5 13\n2 4 7 9 11",
        expected: "YES 2 11",
        description: "Pair exists (2 + 11 = 13)"
      },
      {
        input: "4 100\n10 20 30 40",
        expected: "NO",
        description: "No two capacitors sum to 100"
      },
      {
        input: "6 0\n-8 -3 0 1 3 10",
        expected: "YES -3 3",
        description: "Negative voltages pair (-3 + 3 = 0)"
      }
    ],
    scaleBenchInput: {
      small: "50 75\n" + Array.from({ length: 50 }, (_, i) => i * 2).join(" "),
      medium: "1000 1500\n" + Array.from({ length: 1000 }, (_, i) => i * 2).join(" "),
      large: "25000 37500\n" + Array.from({ length: 25000 }, (_, i) => i * 2).join(" ")
    },
    templates: {
      python: `# Python 3 - Dual Core Capacitor Resonance
# Input:
# Line 1: N TARGET
# Line 2: N space-separated sorted integers
# Output: "YES X Y" (where X <= Y) or "NO"

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    left = 0
    right = n - 1
    
    while left < right:
        current_sum = arr[left] + arr[right]
        if current_sum == target:
            print(f"YES {arr[left]} {arr[right]}")
            return
        elif current_sum < target:
            left += 1
        else:
            right -= 1
            
    print("NO")

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Two Pointers Target Sum
const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const target = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  let left = 0;
  let right = n - 1;
  
  while (left < right) {
    const sum = arr[left] + arr[right];
    if (sum === target) {
      console.log(\`YES \${arr[left]} \${arr[right]}\`);
      return;
    }
    if (sum < target) left++;
    else right--;
  }
  
  console.log("NO");
}

solve();
`,
      cpp: `// C++ - Two Pointers Target Sum
#include <iostream>
#include <vector>

using namespace std;

int main() {
    int n, target;
    if (!(cin >> n >> target)) return 0;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    int left = 0, right = n - 1;
    while(left < right) {
        int sum = arr[left] + arr[right];
        if(sum == target) {
            cout << "YES " << arr[left] << " " << arr[right] << endl;
            return 0;
        }
        if(sum < target) left++;
        else right--;
    }
    
    cout << "NO" << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    l, r = 0, n - 1
    while l < r:
        s = arr[l] + arr[r]
        if s == target:
            print(f"YES {arr[l]} {arr[r]}")
            return
        elif s < target:
            l += 1
        else:
            r -= 1
    print("NO")

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const target = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let l = 0, r = n - 1;
let found = false;
while (l < r) {
  const s = arr[l] + arr[r];
  if (s === target) {
    console.log(\`YES \${arr[l]} \${arr[r]}\`);
    found = true;
    break;
  }
  if (s < target) l++;
  else r--;
}
if (!found) console.log("NO");
`
    }
  },

  wave_5_a_star: {
    id: "wave_5_a_star",
    wave: 5,
    title: "A* Grid Navigation",
    subtitle: "Heuristic Shortest Path",
    description: "Navigate a robot through a four-directional grid containing walls. Use A* with Manhattan distance to find the minimum number of steps from S to G, or report -1 when no route exists.",
    bottleneckReason: "Blindly exploring the entire grid wastes time; A* prioritizes positions that are both close to the start and promising routes to the goal.",
    targetComplexity: "O(RC log(RC))",
    unacceptableComplexity: "O((RC)²)",
    targetMs: 200.0,
    hints: [
"Treat each non-wall cell as a graph vertex with unit-cost edges to its four neighbors.",
"Use Manhattan distance |row - goalRow| + |col - goalCol| as an admissible heuristic.",
"Keep the best known distance for each cell and skip stale priority-queue entries."
    ],
    testCases: [
{
  input: "3 4\nS...\n.##.\n...G",
  expected: "5",
  description: "Shortest route detours around walls"
},
{
  input: "3 3\nS#G\n###\n...",
  expected: "-1",
  description: "Goal is unreachable"
},
{
  input: "2 3\nS..\n..G",
  expected: "3",
  description: "Open grid with multiple shortest routes"
},
{
  input: "1 5\nS...G",
  expected: "4",
  description: "Single-row route"
}
    ],
    scaleBenchInput: {
small: `20 20\n${Array.from({ length: 20 }, (_, r) => Array.from({ length: 20 }, (_, c) => r === 0 && c === 0 ? "S" : r === 19 && c === 19 ? "G" : ".").join("")).join("\n")}`,
medium: `80 80\n${Array.from({ length: 80 }, (_, r) => Array.from({ length: 80 }, (_, c) => r === 0 && c === 0 ? "S" : r === 79 && c === 79 ? "G" : ".").join("")).join("\n")}`,
large: `150 150\n${Array.from({ length: 150 }, (_, r) => Array.from({ length: 150 }, (_, c) => r === 0 && c === 0 ? "S" : r === 149 && c === 149 ? "G" : ".").join("")).join("\n")}`
    },
    templates: {
python: `# Input: R C followed by R grid rows (S=start, G=goal, #=wall, .=open)
# Output: minimum number of steps, or -1 if unreachable
import heapq
import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
              return
    rows, cols = map(int, raw[:2])
    grid = raw[2:2 + rows]
    start = goal = None
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "S":
                start = (r, c)
            elif grid[r][c] == "G":
                goal = (r, c)

    gr, gc = goal
    distances = [[float("inf")] * cols for _ in range(rows)]
    distances[start[0]][start[1]] = 0
    frontier = [(abs(start[0] - gr) + abs(start[1] - gc), 0, start[0], start[1])]
    directions = ((1, 0), (-1, 0), (0, 1), (0, -1))

    while frontier:
        _, distance, r, c = heapq.heappop(frontier)
        if distance != distances[r][c]:
            continue
        if (r, c) == goal:
            print(distance)
            return
        for dr, dc in directions:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != "#":
                next_distance = distance + 1
                if next_distance < distances[nr][nc]:
                    distances[nr][nc] = next_distance
                    heuristic = abs(nr - gr) + abs(nc - gc)
                    heapq.heappush(frontier, (next_distance + heuristic, next_distance, nr, nc))
    print(-1)

if __name__ == "__main__":
    solve()
`,
javascript: `
const input = require('fs').readFileSync(0, 'utf-8').trim().split(/\\s+/);
const rows = Number(input[0]), cols = Number(input[1]);
const grid = input.slice(2, 2 + rows);
let start = -1, goal = -1;
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    if (grid[r][c] === 'S') start = r * cols + c;
    if (grid[r][c] === 'G') goal = r * cols + c;
  }
}
const goalRow = Math.floor(goal / cols), goalCol = goal % cols;
const distances = Array(rows * cols).fill(Infinity);
distances[start] = 0;
const heap = [];
function push(item) {
  let i = heap.length;
  heap.push(item);
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] <= item[0]) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}
function pop() {
  const first = heap[0], last = heap.pop();
  if (heap.length) {
    let i = 0;
    while (true) {
let child = i * 2 + 1;
if (child >= heap.length) break;
if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
if (heap[child][0] >= last[0]) break;
heap[i] = heap[child];
i = child;
    }
    heap[i] = last;
  }
  return first;
}
push([Math.abs(Math.floor(start / cols) - goalRow) + Math.abs(start % cols - goalCol), 0, start]);
let answer = -1;
while (heap.length) {
  const [, distance, cell] = pop();
  if (distance !== distances[cell]) continue;
  if (cell === goal) { answer = distance; break; }
  const r = Math.floor(cell / cols), c = cell % cols;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nr = r + dr, nc = c + dc, next = nr * cols + nc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] === '#') continue;
    const nextDistance = distance + 1;
    if (nextDistance < distances[next]) {
distances[next] = nextDistance;
push([nextDistance + Math.abs(nr - goalRow) + Math.abs(nc - goalCol), nextDistance, next]);
    }
  }
}
console.log(answer);
`,
cpp: `#include <cstdlib>
#include <iostream>
#include <queue>
#include <string>
#include <tuple>
#include <vector>
using namespace std;

int main() {
    int rows, cols;
    if (!(cin >> rows >> cols)) return 0;
    vector<string> grid(rows);
    for (string& row : grid) cin >> row;
    int start = -1, goal = -1;
    for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
  if (grid[r][c] == 'S') start = r * cols + c;
  if (grid[r][c] == 'G') goal = r * cols + c;
    }
    int gr = goal / cols, gc = goal % cols;
    const int INF = 1e9;
    vector<int> distance(rows * cols, INF);
    using State = tuple<int, int, int>;
    priority_queue<State, vector<State>, greater<State>> frontier;
    distance[start] = 0;
    frontier.emplace(abs(start / cols - gr) + abs(start % cols - gc), 0, start);
    const int dr[] = {1, -1, 0, 0}, dc[] = {0, 0, 1, -1};
    while (!frontier.empty()) {
  auto [priority, current, cell] = frontier.top();
  frontier.pop();
  if (current != distance[cell]) continue;
  if (cell == goal) { cout << current << '\\n'; return 0; }
  int r = cell / cols, c = cell % cols;
  for (int i = 0; i < 4; ++i) {
      int nr = r + dr[i], nc = c + dc[i];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] == '#') continue;
      int next = nr * cols + nc, nextDistance = current + 1;
      if (nextDistance < distance[next]) {
          distance[next] = nextDistance;
          frontier.emplace(nextDistance + abs(nr - gr) + abs(nc - gc), nextDistance, next);
      }
  }
    }
    cout << -1 << '\\n';
}
`
    },
    referenceSolutions: {
python: `import heapq
import sys

raw = sys.stdin.read().split()
if raw:
    rows, cols = map(int, raw[:2])
    grid = raw[2:2 + rows]
    start = goal = None
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "S": start = (r, c)
            if grid[r][c] == "G": goal = (r, c)
    gr, gc = goal
    dist = [[float("inf")] * cols for _ in range(rows)]
    dist[start[0]][start[1]] = 0
    heap = [(abs(start[0] - gr) + abs(start[1] - gc), 0, *start)]
    while heap:
        _, d, r, c = heapq.heappop(heap)
        if d != dist[r][c]: continue
        if (r, c) == goal:
            print(d)
            break
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != "#" and d + 1 < dist[nr][nc]:
                dist[nr][nc] = d + 1
                heapq.heappush(heap, (d + 1 + abs(nr - gr) + abs(nc - gc), d + 1, nr, nc))
    else:
        print(-1)
`,
javascript: `const input = require('fs').readFileSync(0, 'utf-8').trim().split(/\\s+/);
const rows = Number(input[0]), cols = Number(input[1]), grid = input.slice(2, 2 + rows);
let start = -1, goal = -1;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  if (grid[r][c] === 'S') start = r * cols + c;
  if (grid[r][c] === 'G') goal = r * cols + c;
}
const gr = Math.floor(goal / cols), gc = goal % cols, dist = Array(rows * cols).fill(Infinity), heap = [];
dist[start] = 0;
function push(x) { let i = heap.length; heap.push(x); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= x[0]) break; heap[i] = heap[p]; i = p; } heap[i] = x; }
function pop() { const x = heap[0], last = heap.pop(); if (heap.length) { let i = 0; while (i * 2 + 1 < heap.length) { let c = i * 2 + 1; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return x; }
push([Math.abs(Math.floor(start / cols) - gr) + Math.abs(start % cols - gc), 0, start]);
let answer = -1;
while (heap.length) {
  const [, d, cell] = pop();
  if (d !== dist[cell]) continue;
  if (cell === goal) { answer = d; break; }
  const r = Math.floor(cell / cols), c = cell % cols;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nr = r + dr, nc = c + dc, next = nr * cols + nc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] === '#') continue;
    if (d + 1 < dist[next]) { dist[next] = d + 1; push([d + 1 + Math.abs(nr - gr) + Math.abs(nc - gc), d + 1, next]); }
  }
}
console.log(answer);
`
    }
  },

  wave_6_minimax: {
    id: "wave_6_minimax",
    wave: 6,
    title: "Minimax Game-Tree Evaluation",
    subtitle: "Adversarial Decision Search",
    description: "Evaluate a complete binary game tree. The first player maximizes the score, players alternate turns at each level, and the final-level values are listed left-to-right. Implement minimax and print the value the first player can guarantee.",
    bottleneckReason: "Choosing a move by looking only at immediate outcomes ignores the opponent's best response and can lead to a losing strategy.",
    targetComplexity: "O(2^D)",
    unacceptableComplexity: "O(4^D)",
    targetMs: 200.0,
    hints: [
"The root is a maximizing node; the next level minimizes, then the roles alternate.",
"At a leaf, return its supplied score.",
"Each internal node returns the maximum or minimum of its two child results."
    ],
    testCases: [
{
  input: "2\n3 5 2 9",
  expected: "3",
  description: "Two rounds with alternating players"
},
{
  input: "1\n-7 4",
  expected: "4",
  description: "Single opponent response"
},
{
  input: "0\n-8",
  expected: "-8",
  description: "Root is already a terminal state"
},
{
  input: "3\n3 5 6 9 1 2 0 -1",
  expected: "5",
  description: "Three levels of adversarial choices"
}
    ],
    scaleBenchInput: {
small: `8\n${Array.from({ length: 2 ** 8 }, (_, i) => (i * 37) % 2001 - 1000).join(" ")}`,
medium: `12\n${Array.from({ length: 2 ** 12 }, (_, i) => (i * 37) % 2001 - 1000).join(" ")}`,
large: `15\n${Array.from({ length: 2 ** 15 }, (_, i) => (i * 37) % 2001 - 1000).join(" ")}`
    },
    templates: {
python: `# Input: depth D (0 <= D <= 20), then 2^D leaf scores left-to-right
# Output: minimax value (the root is the maximizing player)
import sys

def solve():
    raw = list(map(int, sys.stdin.buffer.read().split()))
    if not raw:
        return
    depth = raw[0]
    scores = raw[1:]

    def minimax(level, node):
        if level == depth:
            return scores[node]
        left = minimax(level + 1, node * 2)
        right = minimax(level + 1, node * 2 + 1)
        return max(left, right) if level % 2 == 0 else min(left, right)

    print(minimax(0, 0))

if __name__ == "__main__":
    solve()
`,
javascript: `const input = require('fs').readFileSync(0, 'utf-8').trim().split(/\\s+/).map(Number);
const depth = input[0], scores = input.slice(1);
function minimax(level, node) {
  if (level === depth) return scores[node];
  const left = minimax(level + 1, node * 2);
  const right = minimax(level + 1, node * 2 + 1);
  return level % 2 === 0 ? Math.max(left, right) : Math.min(left, right);
}
console.log(minimax(0, 0));
`,
cpp: `#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

long long minimax(const vector<long long>& scores, int depth, int level, int node) {
    if (level == depth) return scores[node];
    long long left = minimax(scores, depth, level + 1, node * 2);
    long long right = minimax(scores, depth, level + 1, node * 2 + 1);
    return level % 2 == 0 ? max(left, right) : min(left, right);
}

int main() {
    int depth;
    if (!(cin >> depth)) return 0;
    vector<long long> scores(1 << depth);
    for (long long& score : scores) cin >> score;
    cout << minimax(scores, depth, 0, 0) << '\\n';
}
`
    },
    referenceSolutions: {
python: `import sys
raw = list(map(int, sys.stdin.buffer.read().split()))
if raw:
    depth, scores = raw[0], raw[1:]
    def minimax(level, node):
        if level == depth: return scores[node]
        left = minimax(level + 1, node * 2)
        right = minimax(level + 1, node * 2 + 1)
        return max(left, right) if level % 2 == 0 else min(left, right)
    print(minimax(0, 0))
`,
javascript: `const input = require('fs').readFileSync(0, 'utf-8').trim().split(/\\s+/).map(Number);
const depth = input[0], scores = input.slice(1);
function minimax(level, node) {
  if (level === depth) return scores[node];
  const left = minimax(level + 1, node * 2), right = minimax(level + 1, node * 2 + 1);
  return level % 2 === 0 ? Math.max(left, right) : Math.min(left, right);
}
console.log(minimax(0, 0));
`
    }
  }
};
