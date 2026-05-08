What you've written is probably fast enough, but here's some micro optimizations that may or may not be worth it:

You're looping in several places, but only two iterations. Just write the code twice and avoid the for loop.

When you deserialize you're creating an empty object, then writing properties to it one by one. In v8 and others this causes the hidden class backing the object to transition to a new shape with each property assignment. It's more efficient to write two paths so that when the object is not provided you return the new object immediately: return { friction: view.getFloat32(offset + 0, true), mass: ...} - or even better, make two separate functions for these two scenarios so that you can avoid the conditional if you're calling this in a loop.

in seralizeCommandTag you assign to num and then break, but you could just write the value directly and return, omitting the break and the variable. In fact this should just be an if statement if you're really bothered about perf.

Avoid new Array(2) which creates a holey array that is more expensive for engines to work with. Instead instantiate the array with the exact number of slots you're going to use where possible: [0, 0]

If you're really chasing performance and don't care too much about supporting unusual systems you could pass a Float32Array and a UInt32Array around rather than the DataView, and assuming you're always on little endian devices and your data is always aligned to 4 bytes then reading and writing those arrays will be significantly faster than calling the methods on DataView. Obviously this has some downsides.