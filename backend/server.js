
const express = require('express')
const cors = require('cors')
const pool = require('./db')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const app = express()
// Create uploads folder
const uploadDir = path.join(__dirname, 'uploads')

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir)
}

// Image upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir)
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname)
        cb(null, uniqueName)
    }
})

const upload = multer({ storage })

app.use('/uploads', express.static(uploadDir))

app.use(cors())
app.use(express.json())

// Admin Login API
app.post('/api/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required'
            })
        }

        if (
            username !== process.env.ADMIN_USERNAME ||
            !process.env.ADMIN_PASSWORD_HASH ||
            !process.env.JWT_SECRET
        ) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            })
        }

        const isMatch = await bcrypt.compare(
            password,
            process.env.ADMIN_PASSWORD_HASH
        )

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            })
        }

        const token = jwt.sign(
            { username, role: 'admin' },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        )

        res.json({
            success: true,
            message: 'Admin login successful',
            token
        })

    } catch (error) {
        console.error('Admin Login Error:', error)

        res.status(500).json({
            success: false,
            message: 'Login failed'
        })
    }
})

// Verify Admin Token
function verifyAdmin(req, res, next) {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Admin login required'
        })
    }

    const token = authHeader.split(' ')[1]

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        if (decoded.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            })
        }

        next()
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        })
    }
}

// Home API
app.get('/', (req, res) => {
    res.send('Welcome to SmartDine Backend Server!')
})

// Test API
app.get('/api/test', (req, res) => {
    res.json({
        success: true,
        message: 'SmartDine API is working!'
    })
})

// Initialize default food menu
async function initializeFoods() {
    const result = await pool.query(
        'SELECT COUNT(*) FROM foods'
    )

    if (Number(result.rows[0].count) === 0) {
        await pool.query(`
            INSERT INTO foods (name, category, price, available)
            VALUES
            ('Classic Burger', 'Fast Food', 149, TRUE),
            ('Margherita Pizza', 'Pizza', 249, TRUE),
            ('Fresh Salad', 'Healthy', 129, TRUE),
            ('Pasta', 'Italian', 199, FALSE)
        `)
    }
}

// Add New Food
app.post('/api/foods', verifyAdmin, upload.single('image'), async (req, res) => {
    try {
        const { name, category, price } = req.body

        if (!name || !category || price === undefined || Number(price) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid name, category and price are required'
            })
        }

        const image = req.file
            ? '/uploads/' + req.file.filename
            : null

        const result = await pool.query(
            `INSERT INTO foods (name, category, price, available, image)
             VALUES ($1, $2, $3, TRUE, $4)
             RETURNING *`,
            [name, category, Number(price), image]
        )

        res.status(201).json({
            success: true,
            message: 'Food added successfully!',
            food: result.rows[0]
        })

    } catch (error) {
        console.error('Add Food Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to add food'
        })
    }
})

// Update Food
app.put('/api/foods/:id', verifyAdmin, upload.single('image'), async (req, res) => {
try {
        const { name, category, price } = req.body
        const foodId = req.params.id

        if (!name || !category || price === undefined || Number(price) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid name, category and price are required'
            })
        }

        const image = req.file
    ? '/uploads/' + req.file.filename
    : null

console.log("EDIT UPLOADED FILE:", req.file)
console.log("EDIT SAVED IMAGE PATH:", image)

        const result = await pool.query(
            `UPDATE foods
             SET name = $1,
                 category = $2,
                 price = $3,
                 image = COALESCE($4, image)
             WHERE id = $5
             RETURNING *`,
            [name, category, Number(price), image, foodId]
        )

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Food not found'
            })
        }

        res.json({
            success: true,
            message: 'Food updated successfully!',
            food: result.rows[0]
        })

    } catch (error) {
        console.error('Update Food Error:', error)
        res.status(500).json({
            success: false,
            message: 'Unable to update food'
        })
    }
})

// // Update Order Status (existing second route)
app.put('/api/orders/:id', verifyAdmin, async (req, res) => {
try {
        const { status, rejection_reason } = req.body
        const orderId = req.params.id

        const allowedStatuses = [
            'Pending',
            'Preparing',
            'Ready',
            'Served',
            'Rejected'
        ]

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid order status'
            })
        }

        if (status === 'Rejected' && !rejection_reason?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a rejection reason'
            })
        }

        const reason = status === 'Rejected'
            ? rejection_reason.trim()
            : null

        const result = await pool.query(
            `UPDATE orders
             SET status = $1,
                 rejection_reason = $2
             WHERE id = $3
             RETURNING *`,
            [status, reason, orderId]
        )

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Order not found!'
            })
        }

        const orderResult = await pool.query(
            `SELECT
                o.id,
                o.table_number AS table,
                o.total,
                o.status,
                o.rejection_reason,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', oi.food_id,
                            'name', oi.food_name,
                            'price', oi.price,
                            'quantity', oi.quantity
                        )
                    ) FILTER (WHERE oi.id IS NOT NULL),
                    '[]'
                ) AS items
             FROM orders o
             LEFT JOIN order_items oi ON o.id = oi.order_id
             WHERE o.id = $1
             GROUP BY o.id`,
            [orderId]
        )

        res.json({
            success: true,
            message: 'Order status updated successfully!',
            order: orderResult.rows[0]
        })

    } catch (error) {
        console.error(error)

        res.status(500).json({
            success: false,
            message: 'Unable to update order status'
        })
    }
})

// Update Food Availability
app.patch('/api/foods/:id/availability', verifyAdmin, async (req, res) => {
try {
        const { available } = req.body
        const foodId = req.params.id

        if (typeof available !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'Availability must be true or false'
            })
        }

        const result = await pool.query(
            `UPDATE foods
             SET available = $1
             WHERE id = $2
             RETURNING *`,
            [available, foodId]
        )

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Food not found'
            })
        }

        res.json({
            success: true,
            message: 'Food availability updated successfully!',
            food: result.rows[0]
        })

    } catch (error) {
        console.error('Availability Update Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to update food availability'
        })
    }
})

// Delete Food
app.delete('/api/foods/:id', verifyAdmin, async (req, res) => {
try {
        const foodId = req.params.id

        const result = await pool.query(
            `DELETE FROM foods
             WHERE id = $1
             RETURNING *`,
            [foodId]
        )

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Food not found'
            })
        }

        res.json({
            success: true,
            message: 'Food deleted successfully!',
            food: result.rows[0]
        })

    } catch (error) {
        console.error('Delete Food Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to delete food. It may be linked to an existing order.'
        })
    }
})

// Get All Foods
app.get('/api/foods', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM foods ORDER BY id'
        )

        res.json(result.rows)

    } catch (error) {
        console.error(error)

        res.status(500).json({
            success: false,
            message: 'Unable to fetch foods'
        })
    }
})

// Get All Orders
app.get('/api/orders', verifyAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                o.id,
                o.table_number AS table,
                o.total,
                o.status,
                o.rejection_reason,
                o.payment_method,
                o.payment_status,
                o.transaction_id,
                o.created_at,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', oi.food_id,
                            'name', oi.food_name,
                            'price', oi.price,
                            'quantity', oi.quantity
                        )
                    ) FILTER (WHERE oi.id IS NOT NULL),
                    '[]'
                ) AS items
            FROM orders o
            LEFT JOIN order_items oi ON o.id = oi.order_id
            GROUP BY o.id
            ORDER BY o.created_at DESC
        `)

        res.json(result.rows)

    } catch (error) {
        console.error(error)

        res.status(500).json({
            success: false,
            message: 'Unable to fetch orders'
        })
    }
})

// Get All Customer Feedback
app.get('/api/feedback', verifyAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                f.id,
                f.order_id,
                f.rating,
                f.comment,
                f.created_at,
                o.table_number
            FROM feedback f
            LEFT JOIN orders o ON f.order_id = o.id
            ORDER BY f.created_at DESC
        `)

        res.json(result.rows)

    } catch (error) {
        console.error('Get Feedback Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to fetch feedback'
        })
    }
})

// Customer Feedback API
app.post('/api/feedback', async (req, res) => {
    try {
        const { order_id, rating, comment } = req.body

        if (!order_id || !rating) {
            return res.status(400).json({
                success: false,
                message: 'Order ID and rating are required'
            })
        }

        const numericRating = Number(rating)

        if (!Number.isInteger(numericRating) ||
            numericRating < 1 ||
            numericRating > 5) {
            return res.status(400).json({
                success: false,
                message: 'Rating must be between 1 and 5'
            })
        }

        const result = await pool.query(
            `INSERT INTO feedback (order_id, rating, comment)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [order_id, numericRating, comment || null]
        )

        res.status(201).json({
            success: true,
            message: 'Feedback submitted successfully!',
            feedback: result.rows[0]
        })

    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Feedback already submitted for this order'
            })
        }

        console.error('Feedback Error:', error)

        return res.status(500).json({
            success: false,
            message: 'Unable to submit feedback'
        })
    }
})

// Demo Payment API
app.post('/api/orders/:id/demo-payment', async (req, res) => {
    try {
        const orderId = req.params.id

        const result = await pool.query(
            `UPDATE orders
             SET payment_status = 'Paid',
                 transaction_id = $1
             WHERE id = $2
               AND payment_status = 'Unpaid'
               AND payment_method IN ('UPI', 'Card')
             RETURNING id, payment_method, payment_status, transaction_id`,
            ['DEMO-' + Date.now(), orderId]
        )

        if (result.rowCount === 0) {
            return res.status(400).json({
                success: false,
                message: 'Order not found or payment cannot be completed'
            })
        }

        res.json({
            success: true,
            message: 'Demo payment successful!',
            payment: result.rows[0]
        })

    } catch (error) {
        console.error('Demo Payment Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to complete demo payment'
        })
    }
})

// Place New Order
app.post('/api/orders', async (req, res) => {
    const client = await pool.connect()

    try {
        const { table, items, total, payment_method } = req.body

        if (!table || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Table and order items are required'
            })
        }

        const method = payment_method || 'Cash'

        if (!['Cash', 'UPI', 'Card'].includes(method)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment method'
            })
        }

        await client.query('BEGIN')

        const orderId = 'SD' + Date.now().toString().slice(-6)

        await client.query(
            `INSERT INTO orders
            (id, table_number, total, status, payment_method, payment_status)
            VALUES ($1, $2, $3, $4, $5, $6)`,
            [
                orderId,
                table,
                total,
                'Pending',
                method,
                'Unpaid'
            ]
        )

        for (const item of items) {
            const quantity = Number(item.quantity ?? item.qty ?? 1)

            await client.query(
                `INSERT INTO order_items
                (order_id, food_id, food_name, quantity, price)
                VALUES ($1, $2, $3, $4, $5)`,
                [
                    orderId,
                    item.id || null,
                    item.name,
                    quantity,
                    item.price
                ]
            )
        }

        await client.query('COMMIT')

        res.status(201).json({
            success: true,
            message: 'Order placed successfully!',
            order: {
                id: orderId,
                table,
                items,
                total,
                status: 'Pending',
                payment_method: method,
                payment_status: 'Unpaid'
            }
        })

    } catch (error) {
        await client.query('ROLLBACK')
        console.error('Order Error:', error)

        res.status(500).json({
            success: false,
            message: 'Unable to place order'
        })

    } finally {
        client.release()
    }
})

// Update Order Status (existing second route)
// app.put('/api/orders/:id', verifyAdmin, async (req, res) => {
// try {
//         const { status } = req.body
//         const orderId = req.params.id

//         const allowedStatuses = [
//             'Pending',
//             'Preparing',
//             'Ready',
//             'Served',
//             'Rejected'
//         ]

//         if (!allowedStatuses.includes(status)) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Invalid order status'
//             })
//         }

//         const result = await pool.query(
//             `UPDATE orders
//              SET status = $1
//              WHERE id = $2
//              RETURNING *`,
//             [status, orderId]
//         )

//         if (result.rowCount === 0) {
//             return res.status(404).json({
//                 success: false,
//                 message: 'Order not found!'
//             })
//         }

//         const orderResult = await pool.query(
//             `SELECT
//                 o.id,
//                 o.table_number AS table,
//                 o.total,
//                 o.status,
//                 COALESCE(
//                     json_agg(
//                         json_build_object(
//                             'id', oi.food_id,
//                             'name', oi.food_name,
//                             'price', oi.price,
//                             'quantity', oi.quantity
//                         )
//                     ) FILTER (WHERE oi.id IS NOT NULL),
//                     '[]'
//                 ) AS items
//              FROM orders o
//              LEFT JOIN order_items oi ON o.id = oi.order_id
//              WHERE o.id = $1
//              GROUP BY o.id`,
//             [orderId]
//         )

//         res.json({
//             success: true,
//             message: 'Order status updated successfully!',
//             order: orderResult.rows[0]
//         })

//     } catch (error) {
//         console.error(error)

//         res.status(500).json({
//             success: false,
//             message: 'Unable to update order status'
//         })
//     }
// })

// Start Server
const PORT = 5000

async function startServer() {
    try {
        await initializeFoods()

        app.listen(PORT, () => {
            console.log(`SmartDine Server running at http://localhost:${PORT}`)
            console.log('PostgreSQL Database Connected!')
        })

    } catch (error) {
        console.error('Database initialization failed:', error.message)
    }
}

startServer()
