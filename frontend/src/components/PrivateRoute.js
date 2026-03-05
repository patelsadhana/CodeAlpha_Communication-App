import { Navigate } from 'react-router-dom';

const PrivateRoute = ({ component: Component, user }) => {
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Component />;
};

export default PrivateRoute;
