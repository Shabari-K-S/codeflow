export interface CodeExample {
    id: string;
    name: string;
    description: string;
    language: 'javascript' | 'python' | 'c' | 'java';
    category: 'recursion' | 'sorting' | 'search' | 'memory' | 'loops' | 'basics';
    code: string;
}

export const CODE_EXAMPLES: CodeExample[] = [
    // JavaScript
    {
        id: 'js-fibonacci',
        name: 'Fibonacci Recursion',
        description: 'Classic recursive Fibonacci calculation demonstrating call stack frames and branching.',
        language: 'javascript',
        category: 'recursion',
        code: `// Fibonacci Sequence (Recursive) 🌊
function fibonacci(n) {
  if (n <= 1) {
    return n;
  }
  return fibonacci(n - 1) + fibonacci(n - 2);
}

let n = 5;
let result = fibonacci(n);
console.log("Fibonacci(" + n + ") =", result);
`
    },
    {
        id: 'js-bubble-sort',
        name: 'Bubble Sort Algorithm',
        description: 'Nested loops with element swapping and array state tracking.',
        language: 'javascript',
        category: 'sorting',
        code: `// Bubble Sort Algorithm
let arr = [64, 34, 25, 12, 22, 11, 90];
let n = arr.length;

console.log("Initial array:", arr);

for (let i = 0; i < n - 1; i++) {
  for (let j = 0; j < n - i - 1; j++) {
    if (arr[j] > arr[j + 1]) {
      // Swap elements
      let temp = arr[j];
      arr[j] = arr[j + 1];
      arr[j + 1] = temp;
    }
  }
}

console.log("Sorted array:", arr);
`
    },
    {
        id: 'js-binary-search',
        name: 'Binary Search',
        description: 'Divide and conquer algorithm with conditional flow and index pointers.',
        language: 'javascript',
        category: 'search',
        code: `// Binary Search Algorithm
function binarySearch(arr, target) {
  let left = 0;
  let right = arr.length - 1;

  while (left <= right) {
    let mid = Math.floor((left + right) / 2);
    
    if (arr[mid] === target) {
      return mid; // Found target at index mid
    }
    
    if (arr[mid] < target) {
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  
  return -1; // Not found
}

let numbers = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
let target = 23;
let foundIndex = binarySearch(numbers, target);
console.log("Target", target, "found at index:", foundIndex);
`
    },
    {
        id: 'js-factorial',
        name: 'Factorial & Recursion',
        description: 'Clean recursion demonstrating base case and return unwinding.',
        language: 'javascript',
        category: 'recursion',
        code: `// Factorial Calculation
function factorial(n) {
  if (n <= 1) {
    return 1;
  }
  return n * factorial(n - 1);
}

let number = 5;
let fact = factorial(number);
console.log("Factorial of", number, "=", fact);
`
    },

    // Python
    {
        id: 'py-fibonacci',
        name: 'Fibonacci (Python)',
        description: 'Recursive Fibonacci in Python with function definitions.',
        language: 'python',
        category: 'recursion',
        code: `# Python Fibonacci Sequence
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

n = 5
result = fibonacci(n)
print("Fibonacci result:", result)
`
    },
    {
        id: 'py-selection-sort',
        name: 'Selection Sort (Python)',
        description: 'Iterative minimum search and list swap in Python.',
        language: 'python',
        category: 'sorting',
        code: `# Selection Sort in Python
nums = [29, 10, 14, 37, 13]
n = len(nums)

for i in range(n):
    min_idx = i
    for j in range(i + 1, n):
        if nums[j] < nums[min_idx]:
            min_idx = j
            
    # Swap minimum with current
    temp = nums[i]
    nums[i] = nums[min_idx]
    nums[min_idx] = temp

print("Sorted list:", nums)
`
    },
    {
        id: 'py-binary-search',
        name: 'Binary Search (Python)',
        description: 'Logarithmic search on sorted Python list.',
        language: 'python',
        category: 'search',
        code: `# Binary Search in Python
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

data = [3, 9, 14, 19, 25, 31, 42, 60]
target = 25
pos = binary_search(data, target)
print("Found target at position:", pos)
`
    },

    // C
    {
        id: 'c-dynamic-memory',
        name: 'Dynamic Memory & Pointers (C)',
        description: 'Demonstrates malloc, heap memory allocation, pointer indexing, and free.',
        language: 'c',
        category: 'memory',
        code: `// Dynamic Memory & Pointers in C 🧠
#include <stdio.h>
#include <stdlib.h>

int main() {
    int n = 5;
    int *arr = (int*)malloc(n * sizeof(int));
    
    // Populate array in Heap memory
    for (int i = 0; i < n; i++) {
        arr[i] = (i + 1) * 10;
        printf("arr[%d] = %d\\n", i, arr[i]);
    }
    
    // Sum calculation
    int sum = 0;
    for (int i = 0; i < n; i++) {
        sum += arr[i];
    }
    printf("Total Sum: %d\\n", sum);
    
    free(arr);
    return 0;
}
`
    },
    {
        id: 'c-pointer-swap',
        name: 'Pointer Pass-by-Reference (C)',
        description: 'Demonstrates stack memory references and value swap via pointers.',
        language: 'c',
        category: 'memory',
        code: `// Pointer Swap in C
#include <stdio.h>

void swap(int *x, int *y) {
    int temp = *x;
    *x = *y;
    *y = temp;
}

int main() {
    int a = 42;
    int b = 99;
    
    printf("Before: a = %d, b = %d\\n", a, b);
    swap(&a, &b);
    printf("After:  a = %d, b = %d\\n", a, b);
    
    return 0;
}
`
    },
    {
        id: 'c-fibonacci',
        name: 'Fibonacci (C)',
        description: 'C recursive function with integer parameters and stack tracking.',
        language: 'c',
        category: 'recursion',
        code: `// Fibonacci in C
#include <stdio.h>

int fibonacci(int n) {
    if (n <= 1) {
        return n;
    }
    return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    int n = 5;
    int result = fibonacci(n);
    printf("Fibonacci(%d) = %d\\n", n, result);
    return 0;
}
`
    },

    // Java
    {
        id: 'java-fibonacci',
        name: 'Fibonacci (Java)',
        description: 'Java class structure with static recursive method and console output.',
        language: 'java',
        category: 'recursion',
        code: `// Fibonacci in Java
public class Main {
    public static int fibonacci(int n) {
        if (n <= 1) {
            return n;
        }
        return fibonacci(n - 1) + fibonacci(n - 2);
    }

    public static void main(String[] args) {
        int n = 5;
        int result = fibonacci(n);
        System.out.println("Fibonacci(" + n + ") = " + result);
    }
}
`
    },
    {
        id: 'java-binary-search',
        name: 'Binary Search (Java)',
        description: 'Java array search with while loops and conditions.',
        language: 'java',
        category: 'search',
        code: `// Binary Search in Java
public class Main {
    public static int search(int[] arr, int target) {
        int left = 0;
        int right = arr.length - 1;
        
        while (left <= right) {
            int mid = (left + right) / 2;
            if (arr[mid] == target) {
                return mid;
            }
            if (arr[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] data = { 5, 12, 18, 27, 34, 49, 63 };
        int target = 34;
        int idx = search(data, target);
        System.out.println("Found at index: " + idx);
    }
}
`
    }
];
